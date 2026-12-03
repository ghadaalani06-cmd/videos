// ScreenStudio meeting signaling server. Media remains peer-to-peer; this service relays signaling only.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const MAX_PEOPLE = 10;
const MAX_MESSAGE_BYTES = 32768;
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const ALLOWED_ORIGINS = new Set((process.env.ALLOWED_ORIGINS || 'https://videos-delta-eight.vercel.app,http://localhost:3000,http://localhost:8080').split(',').map(x => x.trim()).filter(Boolean));
let ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
try { if (process.env.ICE_SERVERS) ICE = JSON.parse(process.env.ICE_SERVERS); } catch (_) {}

const rooms = new Map(); // roomId -> Map(peerId -> {res,name,userId})
const tickets = new Map(); // one-time EventSource tickets
const rates = new Map();
const MIME = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8' };
const PRIVATE = new Set(['server.js','package.json','Dockerfile']);
const ROOM_RE = /^[a-z0-9-]{4,48}$/;
const PEER_RE = /^[a-z0-9]{6,32}$/;

function json(res, code, obj) { res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(obj)); }
function cors(req,res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  }
  return !origin || ALLOWED_ORIGINS.has(origin);
}
function rateLimit(key, limit=60, windowMs=60000) {
  const now=Date.now(), entry=rates.get(key);
  if(!entry || now-entry.start>=windowMs){rates.set(key,{start:now,count:1});return true;}
  entry.count++; return entry.count<=limit;
}
async function verifyToken(token) {
  if(!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Server authentication is not configured');
  if(!token || token.length>4096) return null;
  const response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token}});
  if(!response.ok) return null;
  const user=await response.json();
  return user && user.id ? user : null;
}
function bearer(req) { const h=req.headers.authorization||''; return h.startsWith('Bearer ')?h.slice(7):''; }
function sse(res,event,data){res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n');}
function broadcast(room,exceptId,event,data){for(const [id,p] of room)if(id!==exceptId)sse(p.res,event,data);}
function readBody(req,limit=MAX_MESSAGE_BYTES){return new Promise((resolve,reject)=>{let size=0;const chunks=[];req.on('data',c=>{size+=c.length;if(size>limit){reject(new Error('too large'));req.destroy();}else chunks.push(c);});req.on('end',()=>resolve(Buffer.concat(chunks).toString('utf8')));req.on('error',reject);});}

const server=http.createServer(async(req,res)=>{
  if(!cors(req,res)) return json(res,403,{error:'Origin not allowed'});
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  const u=new URL(req.url,'http://localhost');
  const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim();
  if(!rateLimit('ip:'+ip,120)) return json(res,429,{error:'Too many requests. Try again shortly.'});

  if(u.pathname==='/api/health') return json(res,200,{ok:true});
  if(u.pathname==='/api/config') return json(res,200,{iceServers:ICE,maxPeople:MAX_PEOPLE});

  if(u.pathname==='/api/events-ticket' && req.method==='POST'){
    let user; try{user=await verifyToken(bearer(req));}catch(e){return json(res,503,{error:e.message});}
    if(!user) return json(res,401,{error:'Sign in required'});
    if(!rateLimit('ticket:'+user.id,20)) return json(res,429,{error:'Too many meeting requests'});
    const ticket=crypto.randomBytes(32).toString('hex');
    tickets.set(ticket,{userId:user.id,expires:Date.now()+60000});
    return json(res,200,{ticket});
  }

  if(u.pathname==='/api/events' && req.method==='GET'){
    const roomId=(u.searchParams.get('room')||'').toLowerCase();
    const peerId=(u.searchParams.get('peer')||'').toLowerCase();
    const name=(u.searchParams.get('name')||'Guest').slice(0,40);
    const ticket=u.searchParams.get('ticket')||'';
    const ticketData=tickets.get(ticket); tickets.delete(ticket);
    if(!ticketData || ticketData.expires<Date.now()) return json(res,401,{error:'Meeting ticket expired. Rejoin the room.'});
    if(!ROOM_RE.test(roomId)||!PEER_RE.test(peerId)) return json(res,400,{error:'Invalid room or participant'});
    if(!rateLimit('user:'+ticketData.userId,60)) return json(res,429,{error:'Too many meeting messages'});
    let room=rooms.get(roomId); if(!room){room=new Map();rooms.set(roomId,room);}
    if(room.size>=MAX_PEOPLE&&!room.has(peerId)) return json(res,429,{error:'This meeting is full'});
    if([...room.values()].some(p=>p.userId===ticketData.userId)) return json(res,409,{error:'This account is already connected to this meeting'});
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
    res.write(': connected\n\n');
    const others=[...room.entries()].map(([id,p])=>({id,name:p.name}));
    room.set(peerId,{res,name,userId:ticketData.userId});
    sse(res,'welcome',{id:peerId,peers:others});
    broadcast(room,peerId,'peer-joined',{id:peerId,name});
    const hb=setInterval(()=>{try{res.write(': hb\n\n');}catch(_){}},20000);
    req.on('close',()=>{clearInterval(hb);const cur=rooms.get(roomId);if(cur&&cur.get(peerId)?.res===res){cur.delete(peerId);broadcast(cur,peerId,'peer-left',{id:peerId});if(!cur.size)rooms.delete(roomId);}});
    return;
  }

  if(u.pathname==='/api/send' && req.method==='POST'){
    let user; try{user=await verifyToken(bearer(req));}catch(e){return json(res,503,{error:e.message});}
    if(!user) return json(res,401,{error:'Sign in required'});
    if(!rateLimit('user:'+user.id,120)) return json(res,429,{error:'Too many meeting messages'});
    try{
      const body=JSON.parse(await readBody(req));
      const room=rooms.get(String(body.room||'').toLowerCase());
      const sender=room&&room.get(String(body.from||''));
      if(!sender||sender.userId!==user.id) return json(res,403,{error:'Not a participant in this meeting'});
      const type=String(body.type||'');
      if(!['signal','state','chat','caption','rec'].includes(type)) return json(res,400,{error:'Unsupported message type'});
      const payload=body.payload;
      if(!payload||typeof payload!=='object'||JSON.stringify(payload).length>16000) return json(res,400,{error:'Invalid message payload'});
      const msg={from:body.from,type,payload};
      if(body.to){const target=room.get(String(body.to));if(target)sse(target.res,'msg',msg);}
      else broadcast(room,body.from,'msg',msg);
      res.writeHead(204,{'Cache-Control':'no-store'});return res.end();
    }catch(_){return json(res,400,{error:'Invalid request'});}
  }

  let rel; try{rel=decodeURIComponent(u.pathname);}catch(_){return json(res,400,{error:'Bad path'});}
  if(rel==='/')rel='/index.html';
  const file=path.normalize(path.join(ROOT,rel)),base=path.basename(file);
  if(!file.startsWith(ROOT)||PRIVATE.has(base)||base.startsWith('.')){res.writeHead(404);return res.end('Not found');}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});res.end(data);});
});
server.listen(PORT,()=>console.log('ScreenStudio meeting server listening on '+PORT));

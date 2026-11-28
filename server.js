// Meeting-room signaling server: connects people, relays chat + mic/camera status.
// Video/audio go directly between browsers (WebRTC). Run: npm install && npm start
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const PORT=process.env.PORT||8080;
const srv=http.createServer((q,r)=>{fs.readFile(path.join(__dirname,'index.html'),(e,d)=>{r.writeHead(e?404:200,{'Content-Type':'text/html; charset=utf-8'});r.end(d)})});
const wss=new WebSocketServer({server:srv}),rooms=new Map();
wss.on('connection',ws=>{
  ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}
    if(m.type==='join'){
      ws.id=String(m.id);ws.room=String(m.room);ws.name=String(m.name||'Guest').slice(0,40);
      const r=rooms.get(ws.room)||new Map();rooms.set(ws.room,r);
      const peers=[...r.values()].map(p=>({id:p.id,name:p.name}));
      r.set(ws.id,ws);ws.send(JSON.stringify({type:'peers',peers}));
      r.forEach(p=>p!==ws&&p.send(JSON.stringify({type:'joined',id:ws.id,name:ws.name})));return}
    const r=rooms.get(ws.room);if(!r)return;
    m.from=ws.id;m.name=ws.name;const s=JSON.stringify(m);
    if(m.to){const p=r.get(m.to);if(p)p.send(s)}else r.forEach(p=>p!==ws&&p.send(s))});
  ws.on('close',()=>{const r=rooms.get(ws.room);if(!r)return;r.delete(ws.id);
    r.forEach(p=>p.send(JSON.stringify({type:'left',id:ws.id})));if(!r.size)rooms.delete(ws.room)});
});
srv.listen(PORT,()=>console.log('ScreenStudio running at http://localhost:'+PORT));

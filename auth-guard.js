import{createClient}from'https://esm.sh/@supabase/supabase-js@2';
const protectedPages=new Set(['recorder.html','room.html','editor.html','meet.html','camera.html','voice.html','face-recorder.html']);
const page=location.pathname.split('/').pop()||'index.html';
if(protectedPages.has(page)){
 const cfg=window.SCREENSTUDIO_SUPABASE||{};
 const query=page==='room.html'&&/^[a-z0-9-]{4,80}$/i.test(new URLSearchParams(location.search).get('r')||'')?location.search:'';
 const next=page+query;
 if(!cfg.url||!cfg.anonKey){location.replace('auth.html?next='+encodeURIComponent(next))}
 else{
  const client=createClient(cfg.url,cfg.anonKey);
  client.auth.getSession().then(({data,error})=>{if(error||!data.session)location.replace('auth.html?next='+encodeURIComponent(next))});
  client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')location.replace('auth.html?next='+encodeURIComponent(next))});
 }
}
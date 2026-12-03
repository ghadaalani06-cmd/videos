(() => {
const roomInput=document.getElementById('room');
const statusEl=document.getElementById('status');
const copyBtn=document.getElementById('copy');
const messages={
  ready:['Your meeting room is ready. Copy the invite link and share it with the people you want to invite.','غرفة اجتماعك جاهزة. انسخ رابط الدعوة وشاركه مع الأشخاص الذين تريد دعوتهم.'],
  enter:['Enter a room name or meeting link first.','أدخل اسم غرفة الاجتماع أو رابطها أولًا.'],
  copied:['Invite link copied.','تم نسخ رابط الدعوة.']
};
function say(key, fallback){statusEl.dataset.message=key;const ar=document.documentElement.lang==='ar';statusEl.textContent=messages[key]?messages[key][ar?1:0]:fallback;}
function roomName(){return 'screenrec-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');}
function normalizeRoom(value){let v=value.trim();if(!v)return '';try{const u=new URL(v);if(u.hostname==='meet.jit.si')return u.pathname.split('/').filter(Boolean)[0]||'';}catch(_){}return v.replace(/[^a-zA-Z0-9_-]/g,'');}
function invite(room){return 'https://meet.jit.si/'+encodeURIComponent(room);}
document.getElementById('create').addEventListener('click',()=>{const room=roomName();roomInput.value=room;copyBtn.disabled=false;say('ready');window.open(invite(room),'_blank','noopener');});
document.getElementById('join').addEventListener('click',()=>{const room=normalizeRoom(roomInput.value);if(!room){say('enter');return;}roomInput.value=room;copyBtn.disabled=false;window.open(invite(room),'_blank','noopener');});
copyBtn.addEventListener('click',async()=>{const room=normalizeRoom(roomInput.value);if(!room)return;try{await navigator.clipboard.writeText(invite(room));say('copied');}catch(_){statusEl.textContent=invite(room);}});
roomInput.addEventListener('input',()=>{copyBtn.disabled=!normalizeRoom(roomInput.value);});
document.addEventListener('langchange',()=>{const current=statusEl.dataset.message;if(current)say(current);});
})();
(() => {
  const $ = id => document.getElementById(id);
  const DB='screenstudio-face-captures', STORE='captures';
  let stream=null, recorder=null, chunks=[], facing='user', timer=null, started=0, db=null;
  const openDB=()=>new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  const transact=(mode,fn)=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let req=fn(store);tx.oncomplete=()=>resolve(req?.result);tx.onerror=()=>reject(tx.error)});
  const all=()=>new Promise((resolve,reject)=>{const req=db.transaction(STORE).objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.created-a.created));req.onerror=()=>reject(req.error)});
  const save=record=>transact('readwrite',s=>s.put(record));
  const remove=id=>transact('readwrite',s=>s.delete(id));
  const fmt=d=>new Date(d).toLocaleString();
  function status(message){const el=$('face-status');el.dataset.en=message;const ar=document.documentElement.lang==='ar';const map={'Camera is ready. Choose photo or video.':'الكاميرا جاهزة. اختر صورة أو فيديو.','Camera is still starting. Try again in a moment.':'الكاميرا قيد التشغيل. حاول مرة أخرى بعد لحظة.','Photo saved on this device.':'تم حفظ الصورة على هذا الجهاز.','Video saved on this device.':'تم حفظ الفيديو على هذا الجهاز.','Recording video…':'جارٍ تسجيل الفيديو…'};$('face-status').textContent=ar?(map[message]||message.replace('Could not access camera: ','تعذّر الوصول إلى الكاميرا: ').replace('Local capture storage is unavailable: ','التخزين المحلي غير متاح: ')):message}
  async function startCamera(){
    stopCamera();
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}}});
      $('camera').srcObject=stream;$('camera-placeholder').classList.add('hidden');
      ['switch-camera','take-photo','start-record'].forEach(id=>$(id).disabled=false);
      $('start-camera').textContent=document.documentElement.lang==='ar'?'إعادة تشغيل الكاميرا':'Restart camera';status('Camera is ready. Choose photo or video.');
    }catch(err){status('Could not access camera: '+err.message);stopCamera()}
  }
  function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('camera').srcObject=null;$('camera-placeholder').classList.remove('hidden');['switch-camera','take-photo','start-record'].forEach(id=>$(id).disabled=true)}
  $('start-camera').addEventListener('click',startCamera);
  $('switch-camera').addEventListener('click',()=>{facing=facing==='user'?'environment':'user';startCamera()});
  $('take-photo').addEventListener('click',async()=>{
    if(!stream)return;const v=$('camera'),canvas=document.createElement('canvas');canvas.width=v.videoWidth;canvas.height=v.videoHeight;
    if(!canvas.width){status('Camera is still starting. Try again in a moment.');return}
    const ctx=canvas.getContext('2d');if(facing==='user'){ctx.translate(canvas.width,0);ctx.scale(-1,1)}ctx.drawImage(v,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));await save({id:crypto.randomUUID(),type:'photo',blob,created:Date.now(),name:'Face photo'});await renderGallery();status('Photo saved on this device.');
  });
  $('start-record').addEventListener('click',()=>{
    if(!stream)return;chunks=[];const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
    recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    recorder.onstop=async()=>{const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});await save({id:crypto.randomUUID(),type:'video',blob,created:Date.now(),name:'Face video'});await renderGallery();status('Video saved on this device.');};
    recorder.start(500);started=Date.now();$('start-record').classList.add('hidden');$('stop-record').classList.remove('hidden');$('rec-indicator').classList.remove('hidden');
    timer=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);$('record-time').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')},250);status('Recording video…');
  });
  $('stop-record').addEventListener('click',()=>{if(recorder&&recorder.state!=='inactive')recorder.stop();clearInterval(timer);$('stop-record').classList.add('hidden');$('start-record').classList.remove('hidden');$('rec-indicator').classList.add('hidden')});
  async function renderGallery(){
    const items=await all();$('capture-count').textContent=items.length;const host=$('capture-gallery');host.replaceChildren();
    if(!items.length){const empty=document.createElement('div');empty.className='gallery-empty';empty.textContent=document.documentElement.lang==='ar'?'ستظهر صورك ومقاطع الفيديو هنا.':'Your photos and videos will appear here.';host.append(empty);return}
    items.forEach(item=>{
      const url=URL.createObjectURL(item.blob),card=document.createElement('article');card.className='capture-item';
      const media=document.createElement(item.type==='photo'?'img':'video');media.src=url;if(item.type==='video'){media.controls=true;media.playsInline=true}
      const meta=document.createElement('div');meta.className='capture-meta';const title=document.createElement('strong');title.textContent=(document.documentElement.lang==='ar'?(item.type==='photo'?'صورة · ':'فيديو · '):(item.type==='photo'?'Photo · ':'Video · '))+fmt(item.created);
      const actions=document.createElement('div');actions.className='capture-actions';const download=document.createElement('button');download.textContent=document.documentElement.lang==='ar'?'تنزيل':'Download';download.addEventListener('click',()=>{const a=document.createElement('a');a.href=url;a.download='screenstudio-face-'+item.type+'-'+item.id+(item.type==='photo'?'.jpg':'.webm');a.click()});
      const del=document.createElement('button');del.textContent=document.documentElement.lang==='ar'?'حذف':'Delete';del.addEventListener('click',async()=>{if(confirm(document.documentElement.lang==='ar'?'هل تريد حذف هذه اللقطة من هذا الجهاز؟':'Delete this capture from this device?')){await remove(item.id);URL.revokeObjectURL(url);renderGallery()}});
      actions.append(download,del);meta.append(title,actions);card.append(media,meta);host.append(card);
    });
  }
  $('langBtn').addEventListener('click',()=>{const ar=document.documentElement.lang!=='ar';document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';$('langBtn').textContent=ar?'English':'العربية';document.querySelector('.face-heading h1').textContent=ar?'مسجل الوجه':'Face Recorder';document.querySelector('.face-heading p').textContent=ar?'التقط صورة أو سجّل فيديو باستخدام الكاميرا.':'Capture a portrait photo or record a video with your camera.'});
  document.addEventListener('langchange',()=>{if($('face-status').dataset.en)status($('face-status').dataset.en);if(db)renderGallery();if(stream)$('start-camera').textContent=document.documentElement.lang==='ar'?'إعادة تشغيل الكاميرا':'Restart camera'});
  window.addEventListener('pagehide',()=>{if(recorder&&recorder.state!=='inactive')recorder.stop();stopCamera()});
  openDB().then(async value=>{db=value;await renderGallery()}).catch(err=>status('Local capture storage is unavailable: '+err.message));
})();
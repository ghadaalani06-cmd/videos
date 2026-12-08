(() => {
const $ = id => document.getElementById(id);
const status = $('status'), player = $('player'), transcribeBtn = $('transcribe');
// Vercel Functions have a small request-body ceiling. Base64 adds ~33% overhead,
// so keep the source audio below 3 MB to avoid opaque 413 upload failures.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
let recorder = null, stream = null, chunks = [], audioBlob = null, audioUrl = null, paused = false;
function say(s){
 const ar=window.VOICE_LANG?.()==='ar';
 const messages={
 'Recording ready. Play it back or transcribe it.':'اكتمل التسجيل. استمع إليه أو حوّله إلى نص.',
 'Recording…':'جارٍ التسجيل…','Recording paused.':'تم إيقاف التسجيل مؤقتًا.',
 'Audio recording is not supported in this browser.':'تسجيل الصوت غير مدعوم في هذا المتصفح.',
 'Could not start microphone recording.':'تعذّر بدء التسجيل من الميكروفون.',
 'Transcribing audio… this may take a little while.':'جارٍ تفريغ الصوت إلى نص… قد يستغرق ذلك بعض الوقت.',
 'Transcription complete. You can now create a summary or study pack.':'اكتمل التفريغ. يمكنك الآن إنشاء ملخص أو حزمة دراسية.',
 'Add or transcribe a transcript first.':'أضف نصًا أو فرّغ تسجيلًا أولًا.',
 'Creating summary…':'جارٍ إنشاء الملخص…','Summary ready.':'الملخص جاهز.',
 'Add or transcribe a lecture transcript first.':'أضف نص المحاضرة أو فرّغ تسجيلًا أولًا.',
 'Building your lecture study pack…':'جارٍ إعداد الحزمة الدراسية للمحاضرة…',
 'No study notes were returned.':'لم يتم إرجاع ملاحظات دراسية.',
 'Lecture study pack ready. You can copy or download it.':'الحزمة الدراسية جاهزة. يمكنك نسخها أو تنزيلها.',
 'Translating…':'جارٍ الترجمة…','Translation ready.':'اكتملت الترجمة.',
 'Copied to clipboard.':'تم النسخ إلى الحافظة.','Clipboard access was unavailable.':'تعذّر الوصول إلى الحافظة.',
 'Audio file is too large. Please choose a file smaller than 3 MB for transcription.':'الملف الصوتي كبير جدًا. يرجى اختيار ملف أصغر من 3 ميغابايت للتفريغ.',
 'Choose a supported audio file (MP3, WAV, M4A, WebM, or OGG).':'اختر ملفًا صوتيًا مدعومًا (MP3 أو WAV أو M4A أو WebM أو OGG).'
 };
 status.textContent=ar?(messages[s]||s):s;
}
function setAudio(blob){
 if(!blob || !blob.size) { say('Could not load the audio file.'); return; }
 audioBlob=blob;
 if(audioUrl) URL.revokeObjectURL(audioUrl);
 audioUrl=URL.createObjectURL(blob); player.src=audioUrl; player.hidden=false;
 transcribeBtn.disabled=false; $('downloadAudio').disabled=false;
}
$('record').addEventListener('click',async()=>{
 try{
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Audio recording is not supported in this browser.');
  stream=await navigator.mediaDevices.getUserMedia({audio:true}); chunks=[];
  const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(x=>MediaRecorder.isTypeSupported(x));
  recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
  recorder.onstop=()=>{
   const blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});
   setAudio(blob);
   stream?.getTracks().forEach(t=>t.stop());stream=null;
   $('record').disabled=false;$('pause').disabled=true;$('stop').disabled=true;
   $('pause').textContent='Pause';say('Recording ready. Play it back or transcribe it.');
  };
  recorder.start(1000); paused=false;
  $('record').disabled=true;$('pause').disabled=false;$('stop').disabled=false;say('Recording…');
 }catch(e){say(e.message||'Could not start microphone recording.')}
});
$('pause').addEventListener('click',()=>{
 if(!recorder)return;
 if(!paused){recorder.pause();paused=true;$('pause').textContent=window.VOICE_T?.('Resume','استئناف')||'Resume';say('Recording paused.')}
 else{recorder.resume();paused=false;$('pause').textContent=window.VOICE_T?.('Pause','إيقاف مؤقت')||'Pause';say('Recording…')}
});
$('chooseFile').addEventListener('click',()=> $('file').click());
$('stop').addEventListener('click',()=>{
 if(recorder&&recorder.state!=='inactive')recorder.stop();
});
$('file').addEventListener('change',e=>{
 const f=e.target.files?.[0];if(!f)return;
 if(f.size>MAX_AUDIO_BYTES){audioBlob=null;transcribeBtn.disabled=true;$('downloadAudio').disabled=true;say('Audio file is too large. Please choose a file smaller than 3 MB for transcription.');e.target.value='';return}
 const allowed=/\.(mp3|wav|m4a|mp4|webm|ogg|oga|flac)$/i.test(f.name);
 if(!allowed && !f.type.startsWith('audio/')){say('Choose a supported audio file (MP3, WAV, M4A, WebM, or OGG).');e.target.value='';return}
 setAudio(f);say('Audio file ready: '+f.name);
});
$('downloadAudio').addEventListener('click',()=>{
 if(!audioBlob||!audioUrl)return;
 const a=document.createElement('a');a.href=audioUrl;
 a.download='voice-recording.'+((audioBlob.type.includes('mp4'))?'m4a':audioBlob.type.includes('wav')?'wav':audioBlob.type.includes('mpeg')?'mp3':'webm');
 document.body.appendChild(a);a.click();a.remove();
});
async function ai(action,extra={}){
 const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...extra})});
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw new Error(data.error||('AI request failed ('+res.status+'). Check the server configuration and try again.'));
 return data;
}
transcribeBtn.addEventListener('click',async()=>{
 if(!audioBlob)return;
 if(audioBlob.size>MAX_AUDIO_BYTES){say('Audio file is too large. Please choose a file smaller than 3 MB for transcription.');return}
 transcribeBtn.disabled=true;say('Transcribing audio… this may take a little while.');
 try{
  const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(audioBlob)});
  const result=await ai('transcribe',{audio:base64,mimeType:audioBlob.type||'audio/webm'});
  $('transcript').value=result.text||'';say('Transcription complete. You can now create a summary or study pack.');
 }catch(e){say(e.message)}finally{transcribeBtn.disabled=false}
});
$('summary').addEventListener('click',async()=>{
 const text=$('transcript').value.trim();if(!text){say('Add or transcribe a transcript first.');return}
 $('summary').disabled=true;say('Creating summary…');
 try{const r=await ai('summarize',{text});$('summaryOut').textContent=r.text||'No summary was returned.';say('Summary ready.')}catch(e){say(e.message)}finally{$('summary').disabled=false}
});
$('lectureNotes').addEventListener('click',async()=>{
 const text=$('transcript').value.trim();
 if(!text){say('Add or transcribe a lecture transcript first.');return}
 $('lectureNotes').disabled=true;say('Building your lecture study pack…');
 try{
  const r=await ai('lecture-notes',{text});
  $('lectureNotesOut').textContent=r.text||'No study notes were returned.';
  say('Lecture study pack ready. You can copy or download it.');
 }catch(e){say(e.message)}finally{$('lectureNotes').disabled=false}
});
$('translate').addEventListener('click',async()=>{
 const text=$('transcript').value.trim();if(!text){say('Add or transcribe a transcript first.');return}
 $('translate').disabled=true;say('Translating…');
 try{const r=await ai('translate',{text,language:$('language').value});$('translationOut').textContent=r.text||'No translation was returned.';say('Translation ready.')}catch(e){say(e.message)}finally{$('translate').disabled=false}
});
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{
 const text=$(b.dataset.copy).textContent;
 try{await navigator.clipboard.writeText(text);say('Copied to clipboard.')}catch{say('Clipboard access was unavailable.')}
}));
document.querySelectorAll('[data-download]').forEach(b=>b.addEventListener('click',()=>{
 const id=b.dataset.download,text=$(id).textContent;
 const blob=new Blob([text],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;
 a.download=id==='summaryOut'?'lecture-summary.md':id==='translationOut'?'lecture-translation.md':'lecture-study-pack.md';
 document.body.appendChild(a);a.click();a.remove();
 // Revoking synchronously can cancel downloads in some browsers.
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}));
})();
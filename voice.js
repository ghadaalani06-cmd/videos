import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cfg = window.SCREENSTUDIO_SUPABASE || {};
const supabase = cfg.url && cfg.anonKey ? createClient(cfg.url, cfg.anonKey) : null;

(() => {
const $ = id => document.getElementById(id);
const status = $('status'), player = $('player'), transcribeBtn = $('transcribe');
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
 'Copied to clipboard.':'تم النسخ إلى الحافظة.','Clipboard access was unavailable.':'تعذّر الوصول إلى الحافظة.'
 };
 status.textContent=ar?(messages[s]||s):s;
}
function setAudio(blob){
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
  recorder.onstop=()=>{setAudio(new Blob(chunks,{type:recorder.mimeType||'audio/webm'}));stream?.getTracks().forEach(t=>t.stop());stream=null;say('Recording ready. Play it back or transcribe it.')};
  recorder.start(1000); paused=false;
  $('record').disabled=true;$('pause').disabled=false;$('stop').disabled=false;say('Recording…');
 }catch(e){say(e.message||'Could not start microphone recording.')}
});
$('pause').addEventListener('click',()=>{
 if(!recorder)return;
 if(!paused){recorder.pause();paused=true;$('pause').textContent=window.VOICE_T?.('Resume','استئناف')||'Resume';say('Recording paused.')}
 else{recorder.resume();paused=false;$('pause').textContent=window.VOICE_T?.('Pause','إيقاف مؤقت')||'Pause';say('Recording…')}
});
$('stop').addEventListener('click',()=>{
 if(recorder&&recorder.state!=='inactive')recorder.stop();
 $('record').disabled=false;$('pause').disabled=true;$('stop').disabled=true;$('pause').textContent='Pause';
});
$('file').addEventListener('change',e=>{const f=e.target.files?.[0];if(f){if(f.size>15*1024*1024){say('Choose an audio file smaller than 15 MB.');return}setAudio(f);say('Audio file ready: '+f.name)}});
$('downloadAudio').addEventListener('click',()=>{if(!audioBlob)return;const a=document.createElement('a');a.href=audioUrl;a.download='voice-recording.'+((audioBlob.type.includes('mp4'))?'m4a':'webm');a.click()});
async function ai(action,extra={}){
 if(!supabase) throw new Error('Authentication is not configured. Please contact support.');
 const { data: { session }, error } = await supabase.auth.getSession();
 if(error || !session?.access_token) throw new Error('Please sign in again to use Voice Studio.');
 const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...extra})});
 const data=await res.json().catch(()=>({}));
 if(res.status===401){await supabase.auth.signOut();location.assign('auth.html?next=voice.html');}
 if(!res.ok)throw new Error(data.error||'AI request failed');return data;
}
transcribeBtn.addEventListener('click',async()=>{
 if(!audioBlob)return;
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
 try{const r=await ai('summarize',{text});$('summaryOut').textContent=r.text;say('Summary ready.')}catch(e){say(e.message)}finally{$('summary').disabled=false}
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
 try{const r=await ai('translate',{text,language:$('language').value});$('translationOut').textContent=r.text;say('Translation ready.')}catch(e){say(e.message)}finally{$('translate').disabled=false}
});
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{const text=$(b.dataset.copy).textContent;try{await navigator.clipboard.writeText(text);say('Copied to clipboard.')}catch{say('Clipboard access was unavailable.')}}));
document.querySelectorAll('[data-download]').forEach(b=>b.addEventListener('click',()=>{
 const id=b.dataset.download,text=$(id).textContent;
 const blob=new Blob([text],{type:'text/markdown;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=id==='summaryOut'?'lecture-summary.md':id==='translationOut'?'lecture-translation.md':'lecture-study-pack.md';
 a.click();URL.revokeObjectURL(a.href);
}));
})();

// Screen Recorder – no time limit. Recording lives in this tab, so keep it open (it can be in the background).
const $ = (id) => document.getElementById(id);

const el = {
  screen: $('screen'), preview: $('preview'), badge: $('badge'), badgeText: $('badgeText'),
  time: $('time'), size: $('size'), msg: $('msg'),
  sysAudio: $('sysAudio'), mic: $('mic'), quality: $('quality'), fps: $('fps'),
  format: $('format'), countdown: $('countdown'),
  pickFile: $('pickFile'), diskGroup: $('diskGroup'),
  start: $('start'), live: $('live'), pause: $('pause'), stop: $('stop'),
  result: $('result'), download: $('download'), discard: $('discard'), settings: $('settings'),
  camera: $('camera'), camOptions: $('camOptions'), layout: $('layout'), position: $('position'),
  shape: $('shape'), mirror: $('mirror'), canvas: $('composite'),
  posField: $('posField'), shapeField: $('shapeField'),
  source: $('source'), floatBtn: $('floatBtn'),
  isolation: $('isolation'), micOptions: $('micOptions'), meterWrap: $('meterWrap'), meterBar: $('meterBar'),
};

const FORMATS = [
  { label: 'WebM (VP9)', mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { label: 'WebM (VP8)', mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { label: 'MP4 (H.264)', mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
  { label: 'MP4 (H.264)', mime: 'video/mp4', ext: 'mp4' },
];
const BITRATES = { 720: 4e6, 1080: 8e6, 1440: 14e6, 2160: 28e6 };
const HEIGHTS = { 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440], 2160: [3840, 2160] };

let displayStream = null, micStream = null, audioCtx = null, recorder = null;
let chunks = [], bytes = 0, fileHandle = null, writable = null, writeChain = Promise.resolve();
let startedAt = 0, pausedTotal = 0, pausedAt = 0, timer = null, blobUrl = null, currentExt = 'webm';
let recording = false, paused = false, cameraOnlyMode = false;
let camStream = null, camVideo = null, screenVideo = null, canvasStream = null, ctx2d = null;
let compositing = false, timerWorker = null;

// Optional person segmentation for face-camera background effects.
const faceBgMode = $('faceBgMode'), faceBgFile = $('faceBgFile'), faceBgStatus = $('faceBgStatus');
let faceSegmenter = null, faceBgImage = null, faceBgImageId = 0;
let faceOutput = null, faceBusy = false, faceLastSent = 0;
const faceBgColors = {
  violet:['#7c5cff','#1b1e5a'], sunset:['#ff7a59','#e8204a','#5b3df0'],
  ocean:['#0f766e','#164e63','#0f1226'], mint:['#4fe3a0','#0f766e'],
  night:['#0f1226','#2a2f5e'], sand:['#f2d7a6','#e7a97b'], paper:['#eef0ff','#cfd6ff']
};
function faceBackgroundActive(){ return !!faceBgMode && faceBgMode.value !== 'none'; }
function setFaceStatus(message){ if(faceBgStatus) faceBgStatus.textContent=message; }
async function initFaceSegmenter(){
  if(faceSegmenter) return faceSegmenter;
  if(typeof SelfieSegmentation === 'undefined') throw new Error('Background model could not load. Check your internet connection.');
  faceSegmenter = new SelfieSegmentation({locateFile:(file)=>'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/'+file});
  faceSegmenter.setOptions({modelSelection:1});
  faceSegmenter.onResults((results)=>{
    if(!faceOutput || !camVideo || !results.segmentationMask) return;
    const w=faceOutput.width,h=faceOutput.height, out=faceOutput.getContext('2d');
    const person=document.createElement('canvas'); person.width=w; person.height=h;
    const pc=person.getContext('2d');
    pc.drawImage(results.image,0,0,w,h);
    pc.globalCompositeOperation='destination-in';
    pc.drawImage(results.segmentationMask,0,0,w,h);
    out.clearRect(0,0,w,h);
    if(faceBgMode.value==='blur'){
      out.save(); out.filter='blur(16px)'; out.drawImage(results.image,-12,-12,w+24,h+24); out.restore();
    } else if(faceBgMode.value==='image' && faceBgImage){
      const scale=Math.max(w/faceBgImage.width,h/faceBgImage.height),dw=faceBgImage.width*scale,dh=faceBgImage.height*scale;
      out.drawImage(faceBgImage,(w-dw)/2,(h-dh)/2,dw,dh);
    } else {
      const stops=faceBgColors[faceBgMode.value]||faceBgColors.night;
      const g=out.createLinearGradient(0,0,w,h);
      stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));
      out.fillStyle=g; out.fillRect(0,0,w,h);
    }
    out.drawImage(person,0,0,w,h);
  });
  await faceSegmenter.initialize();
  return faceSegmenter;
}
faceBgMode?.addEventListener('change',async()=>{
  if(faceBgMode.value==='image'){faceBgFile.click();return;}
  if(faceBgMode.value==='none'){faceOutput=null;setFaceStatus('Using your original camera background.');return;}
  try{await initFaceSegmenter();setFaceStatus('Background effect ready. It will be applied to the recorded camera.');}
  catch(e){faceBgMode.value='none';setFaceStatus(e.message+' Using original background instead.');}
});
faceBgFile?.addEventListener('change',async()=>{
  const file=faceBgFile.files?.[0]; faceBgFile.value=''; if(!file)return;
  try{
    const img=await createImageBitmap(file); faceBgImage=img; faceBgImageId++;
    faceBgMode.value='image'; await initFaceSegmenter();
    setFaceStatus('Custom background selected.');
  }catch(e){faceBgMode.value='none';setFaceStatus(e.message||'Could not load that image.');}
});
async function updateFaceBackground(){
  if(!faceBackgroundActive() || !camVideo || !faceSegmenter || faceBusy) return;
  const now=performance.now(); if(now-faceLastSent<90)return; faceLastSent=now; faceBusy=true;
  try{await faceSegmenter.send({image:camVideo});}
  catch(e){setFaceStatus('Background effect stopped; using original camera.');faceBgMode.value='none';faceOutput=null;}
  finally{faceBusy=false;}
}

// ---------- setup ----------
(function init() {
  const seen = new Set();
  for (const f of FORMATS) {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported(f.mime)) continue;
    const key = f.ext + f.label;
    if (seen.has(key)) continue;
    seen.add(key);
    const o = document.createElement('option');
    o.value = f.mime; o.textContent = f.label; o.dataset.ext = f.ext;
    el.format.appendChild(o);
  }
  if (!el.format.options.length) say(t('msg.novideo'), true);
  if (!window.showSaveFilePicker) el.diskGroup.hidden = true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    $('unsupported').hidden = false;
    // Camera-only recording uses getUserMedia and must remain available.
  }
})();

function say(text, isError = false) {
  el.msg.textContent = text;
  el.msg.classList.toggle('error', isError);
}
const pad = (n) => String(n).padStart(2, '0');
function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
function fmtSize(b) {
  return b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : (b / 1e6).toFixed(1) + ' MB';
}
function elapsed() {
  return (paused ? pausedAt : Date.now()) - startedAt - pausedTotal;
}
function notifyBackground() {
  try { chrome.runtime.sendMessage({ type: 'recording-state', active: recording, paused }); } catch (_) {}
}

// ---------- save-to-disk (optional, for very long recordings) ----------
el.pickFile.addEventListener('click', async () => {
  try {
    const mime = el.format.value;
    const ext = el.format.selectedOptions[0]?.dataset.ext || 'webm';
    fileHandle = await window.showSaveFilePicker({
      suggestedName: `recording-${stamp()}.${ext}`,
      types: [{ description: 'Video', accept: { [mime.split(';')[0]]: ['.' + ext] } }],
    });
    el.pickFile.textContent = t('pick.set', { name: fileHandle.name });
    el.pickFile.classList.add('set');
    say(t('msg.disk'));
  } catch (e) {
    if (e.name !== 'AbortError') say(t('msg.fileerr', { m: e.message }), true);
  }
});

function stamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

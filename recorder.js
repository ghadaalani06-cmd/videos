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
// ---------- start ----------
el.start.addEventListener('click', startRecording);

async function startRecording() {
  if (recording) return;
  if (!window.MediaRecorder) {
    say(t('msg.novideo'), true);
    return;
  }
  if ((cameraOnlyMode || el.camera.checked || el.mic.checked) &&
      (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)) {
    say('Camera and microphone capture are unavailable in this browser. Try a current browser over HTTPS, or turn off camera and microphone.', true);
    return;
  }
  say('');
  el.start.disabled = true;
  try {
    const [w, h] = HEIGHTS[el.quality.value];
    const fps = Number(el.fps.value);

    if (!cameraOnlyMode) {
      // Screen and Meeting modes require browser screen-capture support.
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('Screen recording is not supported in this browser. Use Camera only, or open this page in a supported desktop browser.');
      }
      // Let the browser's native picker choose a tab, window, or entire screen.
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: !!el.sysAudio.checked,
      });
    } else {
      // Camera-only mode never asks for screen sharing.
      el.camera.checked = true;
      el.layout.value = 'camera';
      el.camOptions.hidden = false;
      el.sysAudio.checked = false;
      syncCamUI();
    }

    if (el.mic.checked) {
      try {
        const iso = el.isolation.value;
        const on = iso !== 'off';
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: on,
            noiseSuppression: on,
            autoGainControl: on,
            voiceIsolation: iso === 'strong',
          },
        });
      } catch (e) {
        say(t('msg.micblocked'), true);
        el.mic.checked = false;
      }
    }

    if (cameraOnlyMode || el.camera.checked || bgOn()) {
      try {
        await startCompositor();
      } catch (e) {
        stopCompositor();
        if (cameraOnlyMode) throw e;
      }
    }

    if (compositing) {
      el.screen.classList.add('has-canvas', 'has-video');
    } else {
      el.preview.srcObject = displayStream;
      el.preview.play().catch(() => {});
      el.screen.classList.add('has-video');
    }

    if (el.countdown.checked) await runCountdown();

    const sourceTrack = cameraOnlyMode
      ? camStream?.getVideoTracks()[0]
      : displayStream?.getVideoTracks()[0];

    const outputTrack = compositing
      ? canvasStream?.getVideoTracks()[0]
      : sourceTrack;

    if (!sourceTrack || sourceTrack.readyState !== 'live' ||
        !outputTrack || outputTrack.readyState !== 'live') {
      throw new Error(cameraOnlyMode
        ? 'Camera video could not be started. Check camera permission and close any other app using the webcam.'
        : 'Screen sharing was stopped.');
    }

    const finalStream = await buildStream();
    const mime = el.format.value;
    currentExt = el.format.selectedOptions[0]?.dataset.ext || 'webm';

    if (!window.MediaRecorder) {
      throw new Error('Recording is not supported in this browser. Try the latest Chrome, Edge, or Safari.');
    }

    recorder = new MediaRecorder(finalStream, {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: BITRATES[el.quality.value],
      audioBitsPerSecond: 128000,
    });

    chunks = [];
    bytes = 0;
    pausedTotal = 0;
    writable = null;
    writeChain = Promise.resolve();

    if (fileHandle) writable = await fileHandle.createWritable();

    recorder.ondataavailable = (e) => {
      if (!e.data || !e.data.size) return;
      bytes += e.data.size;

      if (writable) {
        writeChain = writeChain
          .then(() => writable.write(e.data))
          .catch((err) => say(t('msg.diskfail', { m: err.message }), true));
      } else {
        chunks.push(e.data);
      }
    };

    recorder.onstop = finalize;
    recorder.onerror = (e) => {
      say(t('msg.recerr', { m: e.error?.message || 'unknown' }), true);
    };

    sourceTrack.addEventListener('ended', () => stopRecording());
    if (outputTrack !== sourceTrack) {
      outputTrack.addEventListener('ended', () => stopRecording());
    }

    recorder.start(1000);
    recording = true;
    paused = false;
    startedAt = Date.now();
    timer = setInterval(tick, 250);
    setUI('recording');
    notifyBackground();
    say(t('msg.recording'));
    meetingOnStart();

  } catch (e) {
    cleanupStreams();
    el.screen.classList.remove('has-video');
    el.start.disabled = false;
    refreshBgPreview();
    say(
      e.name === 'NotAllowedError'
        ? t('msg.cancelled')
        : t('msg.startfail', { m: e.message }),
      e.name !== 'NotAllowedError'
    );
  }
}

async function buildStream() {
  const videoTracks = compositing
    ? canvasStream.getVideoTracks()
    : (displayStream
        ? displayStream.getVideoTracks()
        : camStream.getVideoTracks());

  const sysTracks = displayStream ? displayStream.getAudioTracks() : [];
  const micTracks = micStream ? micStream.getAudioTracks() : [];
  let audioTracks = [];

  if (sysTracks.length || micTracks.length) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      await audioCtx.resume().catch(() => {});
      const dest = audioCtx.createMediaStreamDestination();

      if (sysTracks.length) {
        audioCtx.createMediaStreamSource(new MediaStream(sysTracks)).connect(dest);
      }
      if (micTracks.length) {
        await connectMic(new MediaStream(micTracks), dest);
      }

      audioTracks = dest.stream.getAudioTracks();
      mixedTrack = audioTracks[0] || null;
    } else {
      audioTracks = [...sysTracks, ...micTracks];
    }
  } else if (el.sysAudio.checked) {
    say(t('msg.noaudio'));
  }

  return new MediaStream([...videoTracks, ...audioTracks]);
}

function runCountdown() {
  return new Promise((resolve) => {
    let n = 3;

    const tickCount = () => {
      if (n === 0) {
        resolve();
        return;
      }
      say(t('msg.countdown', { n }));
      n--;
      setTimeout(tickCount, 1000);
    };

    tickCount();
  });
}
// ---------- controls ----------
el.pause.addEventListener('click', () => {
  if (!recorder) return;
  if (!paused) {
    recorder.pause(); paused = true; pausedAt = Date.now(); meetingOnPause(true);
    el.pause.textContent = t('resume');
    el.badge.classList.add('paused'); el.badgeText.textContent = t('badge.paused');
    syncFloat();
  } else {
    recorder.resume(); paused = false; pausedTotal += Date.now() - pausedAt; meetingOnPause(false);
    el.pause.textContent = t('pause');
    el.badge.classList.remove('paused'); el.badgeText.textContent = t('badge.rec');
    syncFloat();
  }
  notifyBackground();
});
el.stop.addEventListener('click', stopRecording);

function stopRecording() {
  if (!recorder || recorder.state === 'inactive') return;
  recorder.stop();
}

function tick() {
  el.time.textContent = fmtTime(elapsed());
  el.size.textContent = fmtSize(bytes);
  syncFloat();
}

async function finalize() {
  clearInterval(timer);
  meetingOnStop();
  closeFloat();
  tick();
  recording = false; paused = false;
  notifyBackground();
  cleanupStreams();
  el.preview.srcObject = null;
  el.screen.classList.remove('has-video');

  if (writable) {
    try {
      await writeChain;
      await writable.close();
      say(t('msg.savedto', { name: fileHandle.name, size: fmtSize(bytes) }));
    } catch (e) {
      say(t('msg.finishfail', { m: e.message }), true);
    }
    writable = null; fileHandle = null;
    el.pickFile.textContent = t('pick');
    el.pickFile.classList.remove('set');
    setUI('idle');
    return;
  }

  const blob = new Blob(chunks, { type: el.format.value.split(';')[0] });
  chunks = [];
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = URL.createObjectURL(blob);
  lastBlob = blob;
  window.setShareableVideo?.(blob, `recording-${stamp()}.${currentExt}`);
  el.preview.src = blobUrl;
  el.preview.muted = false;
  el.preview.controls = true;
  el.screen.classList.add('has-video');
  el.download.href = blobUrl;
  el.download.download = `recording-${stamp()}.${currentExt}`;
  setUI('done');
  say(t('msg.finished', { time: fmtTime(elapsed()), size: fmtSize(blob.size) }));
}

el.discard.addEventListener('click', () => {
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = null;
  el.preview.removeAttribute('src');
  el.preview.controls = false; el.preview.muted = true;
  el.screen.classList.remove('has-video');
  el.time.textContent = '00:00:00'; el.size.textContent = '0 MB';
  setUI('idle'); say('');
});

function cleanupStreams() {
  stopMeter();
  stopCompositor();
  el.screen.classList.remove('has-canvas');
  [displayStream, micStream].forEach((s) => s && s.getTracks().forEach((t) => t.stop()));
  displayStream = micStream = null;
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
}

function setUI(mode) {
  document.body.classList.toggle('recording', mode === 'recording');
  const idle = mode === 'idle';
  if (idle && el.camera.checked && !camTestStream) startCamTest();
  if (idle) refreshBgPreview();
  el.start.hidden = !idle;
  el.start.disabled = !idle;
    el.live.hidden = mode !== 'recording';
  el.floatBtn.hidden = mode !== 'recording' || !window.documentPictureInPicture;
  el.badge.hidden = mode !== 'recording';
  el.badge.classList.remove('paused'); el.badgeText.textContent = t('badge.rec');
  el.pause.textContent = t('pause');
  el.result.hidden = mode !== 'done';
  el.settings.querySelectorAll('input,select').forEach((i) => (i.disabled = !idle && !i.closest('#camOptions') && i.id !== 'speechLang' && i.id !== 'meetTitle' && !(compositing && i.closest('#bgOptions'))));
  bgSwatches.querySelectorAll('button').forEach((b) => (b.disabled = !idle && !compositing));
  el.pickFile.disabled = !idle;
}

window.addEventListener('beforeunload', (e) => {
  if (recording) { e.preventDefault(); e.returnValue = ''; }
});


// ---------- camera overlay ----------
function syncCamUI() {
  const L = el.layout.value;
  el.camOptions.hidden = !el.camera.checked;
  const bubble = L === 'small' || L === 'big';
  el.posField.hidden = !bubble;
  el.shapeField.hidden = !bubble;
}
el.camera.addEventListener('change', syncCamUI);
el.layout.addEventListener('change', syncCamUI);
syncCamUI();

function hiddenVideo(stream) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.srcObject = stream;
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
  document.body.appendChild(v);
  v.play().catch(() => {});
  return v;
}
function videoReady(v) {
  return new Promise((resolve) => {
    if (v.readyState >= 2 && v.videoWidth) return resolve();
    const done = () => resolve();
    v.addEventListener('loadeddata', done, { once: true });
    setTimeout(done, 3000);
  });
}

async function startCompositor() {
  if (el.camera.checked) {
    try {
      // Reuse the already-open preview stream instead of reopening the webcam.
      if (camTestPromise) await camTestPromise;
      const previewTrack = camTestStream?.getVideoTracks().find((track) => track.readyState === 'live');
      if (previewTrack) {
        camStream = camTestStream;
        camTestStream = null;
        camTest.srcObject = null;
        camTest.classList.remove('on');
      } else {
        camStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        });
      }
      camVideo = hiddenVideo(camStream);
    } catch (e) {
      camFail(e);
      el.camera.checked = false;
      el.camOptions.hidden = true;
      camStream = null; camVideo = null;
      if (!bgOn()) throw e;
    }
  }
  if (displayStream) screenVideo = hiddenVideo(displayStream);
  await Promise.all([camVideo ? videoReady(camVideo) : null, screenVideo ? videoReady(screenVideo) : null]);

  const sourceVideo = screenVideo || camVideo;
  if (cameraOnlyMode && (!camVideo || !camVideo.videoWidth || !camVideo.videoHeight)) {
    throw new Error('The webcam connected, but no video frames arrived. Check that the camera is not being used by another app, then try again.');
  }
  if (cameraOnlyMode) el.layout.value = 'camera';
  const sourceTrack = displayStream
    ? displayStream.getVideoTracks()[0]
    : camStream?.getVideoTracks()[0];
  if (!sourceTrack || !sourceVideo) {
    throw new Error('Could not start the camera. Check camera permission and try again.');
  }
  const s = sourceTrack.getSettings();
  let W = s.width || sourceVideo.videoWidth || 1920;
  let H = s.height || sourceVideo.videoHeight || 1080;
  const maxH = HEIGHTS[el.quality.value][1];
  if (H > maxH) { W = Math.round(W * maxH / H); H = maxH; }
  el.canvas.width = W - (W % 2);
  el.canvas.height = H - (H % 2);
  ctx2d = el.canvas.getContext('2d', { alpha: false });
  if (!el.canvas.captureStream) throw new Error('This browser cannot record camera video. Try the latest Chrome or Edge.');
  canvasStream = el.canvas.captureStream(Number(el.fps.value));
  if (!canvasStream.getVideoTracks().length) throw new Error('Could not create the camera recording video track.');

  compositing = true;
  // Worker timers are an optimization, not a requirement. Some browsers or
  // privacy settings block workers; fall back to a main-thread draw loop.
  try {
    timerWorker = new Worker(new URL('timer-worker.js', document.baseURI));
    timerWorker.onmessage = drawFrame;
    timerWorker.onerror = () => {
      if (!compositing || !timerWorker) return;
      timerWorker.terminate();
      timerWorker = null;
      drawFallbackTimer();
    };
    timerWorker.onmessageerror = () => {
      if (!compositing || !timerWorker) return;
      timerWorker.terminate();
      timerWorker = null;
      drawFallbackTimer();
    };
    timerWorker.postMessage({ cmd: 'start', interval: Math.round(1000 / Number(el.fps.value)) });
  } catch (workerError) {
    if (timerWorker) timerWorker.terminate();
    timerWorker = null;
    drawFallbackTimer();
  }
  drawFrame();
}

let fallbackDrawTimer = null;
function drawFallbackTimer() {
  clearInterval(fallbackDrawTimer);
  fallbackDrawTimer = setInterval(drawFrame, Math.max(16, Math.round(1000 / Number(el.fps.value))));
}

function stopCompositor() {
  compositing = false;
  if (timerWorker) { timerWorker.postMessage({ cmd: 'stop' }); timerWorker.terminate(); timerWorker = null; }
  clearInterval(fallbackDrawTimer); fallbackDrawTimer = null;
  [camVideo, screenVideo].forEach((v) => { if (v) { v.srcObject = null; v.remove(); } });
  camVideo = screenVideo = null;
  if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
  if (canvasStream) { canvasStream.getTracks().forEach((t) => t.stop()); canvasStream = null; }
}

function drawCover(v, x, y, w, h, mirror) {
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.max(w / vw, h / vh);
  const sw = w / scale, sh = h / scale;
  const sx = (vw - sw) / 2, sy = (vh - sh) / 2;
  ctx2d.save();
  if (mirror) { ctx2d.translate(x + w, y); ctx2d.scale(-1, 1); ctx2d.drawImage(v, sx, sy, sw, sh, 0, 0, w, h); }
  else ctx2d.drawImage(v, sx, sy, sw, sh, x, y, w, h);
  ctx2d.restore();
}
function drawContain(v, x, y, w, h) {
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.min(w / vw, h / vh);
  const dw = vw * scale, dh = vh * scale;
  ctx2d.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawFrame() {
    if (!compositing || !ctx2d) return;
  const W = el.canvas.width, H = el.canvas.height;
  const L = el.layout.value, mirror = el.mirror.checked, hasCam = !!camVideo;
  if(hasCam && faceBackgroundActive()) updateFaceBackground();
  const cameraSource = faceOutput || camVideo;
  if (!bgOn()) { ctx2d.fillStyle = '#0d1620'; ctx2d.fillRect(0, 0, W, H); }

  if (hasCam && L === 'camera') { drawCover(cameraSource, 0, 0, W, H, mirror); return; }

  const side = hasCam && L === 'side';
  const camW = Math.round(W * 0.3);
  drawScreenIn({ x: 0, y: 0, w: side ? W - camW : W, h: H });

  if (side) {
    drawCover(cameraSource, W - camW, 0, camW, H, mirror);
  } else if (hasCam) {
    const d = Math.round(H * (L === 'big' ? 0.44 : 0.26));
    const bw = el.shape.value === 'circle' ? d : Math.round(d * 1.33);
    const m = Math.round(W * 0.02);
    const pos = el.position.value;
    const x = pos.endsWith('r') ? W - bw - m : m;
    const y = pos.startsWith('b') ? H - d - m : m;
    const path = () => {
      ctx2d.beginPath();
      if (el.shape.value === 'circle') ctx2d.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
      else ctx2d.roundRect(x, y, bw, d, d * 0.14);
    };
    ctx2d.save(); path(); ctx2d.clip();
    drawCover(cameraSource, x, y, bw, d, mirror);
    ctx2d.restore();
    path();
    ctx2d.lineWidth = Math.max(3, W * 0.003);
    ctx2d.strokeStyle = '#ffffff';
    ctx2d.stroke();
  }
}

function drawScreenIn(area) {
  if (!bgOn()) { drawContain(screenVideo, area.x, area.y, area.w, area.h); return; }
  const vw = screenVideo.videoWidth, vh = screenVideo.videoHeight;
  if (!vw || !vh) return;
  const aspect = vw / vh;
  ctx2d.drawImage(getBackdrop(el.canvas.width, el.canvas.height, area, aspect), 0, 0);
  const g = frameGeom(area, aspect);
  ctx2d.save();
  ctx2d.beginPath(); ctx2d.roundRect(g.x, g.y, g.dw, g.dh, g.r); ctx2d.clip();
  ctx2d.drawImage(screenVideo, g.x, g.y, g.dw, g.dh);
  ctx2d.restore();
}

// ---------- floating always-on-top controls (so you can stop while working in VS Code etc.) ----------
let pipWin = null, pipTime = null, pipPause = null;

el.floatBtn.addEventListener('click', async () => {
  if (pipWin) { closeFloat(); return; }
  try {
    pipWin = await documentPictureInPicture.requestWindow({ width: 280, height: 120 });
  } catch (e) {
    say(t('msg.floatfail', { m: e.message }), true);
    return;
  }
  const d = pipWin.document;
  d.documentElement.lang = LANG; d.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  const style = d.createElement('style');
  style.textContent = `
    body{margin:0;padding:12px;background:#0f1226;color:#eef0ff;font-family:system-ui,"Segoe UI",sans-serif;display:grid;gap:10px}
    .t{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;text-align:center;letter-spacing:-.02em}
    .r{display:grid;grid-template-columns:1fr 1.4fr;gap:8px}
    button{font:inherit;font-weight:600;padding:9px;border-radius:8px;border:1px solid #2a2f5e;background:#1f2348;color:#fff;cursor:pointer}
    button.s{background:#e8204a;border-color:#e8204a}
    button:focus-visible{outline:3px solid #a594ff}`;
  d.head.appendChild(style);
  pipTime = d.createElement('div'); pipTime.className = 't';
  const row = d.createElement('div'); row.className = 'r';
  pipPause = d.createElement('button'); pipPause.textContent = t('pause');
  const stopB = d.createElement('button'); stopB.textContent = t('stop'); stopB.className = 's';
  pipPause.addEventListener('click', () => el.pause.click());
  stopB.addEventListener('click', () => stopRecording());
  row.append(pipPause, stopB);
  d.body.append(pipTime, row);
  pipWin.addEventListener('pagehide', () => { pipWin = null; pipTime = pipPause = null; el.floatBtn.textContent = t('float'); });
  el.floatBtn.textContent = t('float.close');
  syncFloat();
});

function syncFloat() {
  if (!pipWin || !pipTime) return;
  pipTime.textContent = fmtTime(elapsed());
  pipPause.textContent = paused ? t('resume') : t('pause');
}
function closeFloat() {
  if (pipWin) { try { pipWin.close(); } catch (_) {} }
  pipWin = null; pipTime = pipPause = null;
  el.floatBtn.textContent = t('float');
}


// ---------- voice isolation + mic meter ----------
let analyser = null, meterTimer = null;

el.mic.addEventListener('change', () => { el.micOptions.hidden = !el.mic.checked; });
el.micOptions.hidden = !el.mic.checked;

async function connectMic(stream, dest) {
  const src = audioCtx.createMediaStreamSource(stream);
  let node = src;
  if (el.isolation.value === 'strong') {
    // Cut rumble and hiss, gate out non-speech noise, then even out the volume.
    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 90;
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 14000;
    node.connect(hp); hp.connect(lp); node = lp;
    try {
      await audioCtx.audioWorklet.addModule('gate-processor.js');
      const gate = new AudioWorkletNode(audioCtx, 'voice-gate');
      node.connect(gate); node = gate;
    } catch (e) {
      say(t('msg.gate'), true);
    }
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -26; comp.knee.value = 12; comp.ratio.value = 3;
    comp.attack.value = 0.005; comp.release.value = 0.2;
    node.connect(comp); node = comp;
  }
  node.connect(dest);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  node.connect(analyser);
  startMeter();
}

function startMeter() {
  const buf = new Uint8Array(analyser.fftSize);
  el.meterWrap.hidden = false;
  clearInterval(meterTimer);
  meterTimer = setInterval(() => {
    if (!analyser) return;
    analyser.getByteTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i] - 128));
    el.meterBar.style.width = Math.min(100, (peak / 128) * 140) + '%';
  }, 60);
}
function stopMeter() {
  clearInterval(meterTimer); meterTimer = null; analyser = null;
  el.meterBar.style.width = '0%';
  el.meterWrap.hidden = true;
}


// ---------- hand the recording to the video editor ----------
let lastBlob = null;
$('editBtn').addEventListener('click', async () => {
  if (!lastBlob) return;
  try {
    await ClipStore.put('latest', lastBlob);
    window.open(new URL('editor.html?clip=latest', location.href).href, '_blank');
  } catch (e) {
    say(t('msg.editfail', { m: e.message }), true);
  }
});


// ---------- camera test preview (see your face before you record) ----------
const camTest = $('camLive'), camNote = $('camNote');
let camTestStream = null, camTestPromise = null;

function applyMirror() { camTest.style.transform = el.mirror.checked ? 'scaleX(-1)' : 'none'; }
el.mirror.addEventListener('change', applyMirror);

el.camera.addEventListener('change', () => {
  camNote.hidden = true;
  if (el.camera.checked) startCamTest(); else stopCamTest();
});

async function startCamTest() {
  stopCamTest();
  const pending = (async () => {
    try {
          try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      camTestStream = stream;
      camTest.srcObject = stream;
      camTest.classList.add('on');
      applyMirror();
      await camTest.play();
      camNote.hidden = true;
    } catch (e) {
      camFail(e);
    }
  })();
  camTestPromise = pending;
  await pending;
  camTestPromise = null;
}

function stopCamTest() {
  if (camTestStream) {
    camTestStream.getTracks().forEach((track) => track.stop());
    camTestStream = null;
  }
  camTest.srcObject = null;
  camTest.classList.remove('on');
}

function camFail(e) {
  camNote.hidden = false;
  camNote.textContent = e.name === 'NotAllowedError'
    ? 'Camera permission was denied. Allow camera access in your browser settings.'
    : `Camera unavailable: ${e.message}`;
}


// ---------- background and framing ----------

      

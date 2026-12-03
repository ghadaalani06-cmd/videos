(() => {
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const guides = {
    'recorder.html': {title:'Your first recording',intro:'A quick path from setup to a saved video. Your browser will ask you to choose a screen or window when you start.',steps:['Choose Screen or Meeting mode.','Check your microphone and camera settings below.','Select what to share, then start recording.','Choose Stop and save, then download or open the editor.']},
    'editor.html': {title:'Edit a video in four steps',intro:'The editor works with a video file on your device. Your original file is not changed.',steps:['Open a video file to load the preview.','Play or scrub to find the section you want.','Split at the playhead, then delete the unwanted part.','Preview your result and choose Export video.']},
    'voice.html': {title:'Turn audio into useful notes',intro:'You can record a voice note or upload an audio file. AI tools become available after you create or paste a transcript.',steps:['Record audio or choose an audio file.','Play it back, then select Transcribe audio.','Review and correct the transcript.','Create a summary, study pack or translation.']},
    'room.html': {title:'Start a meeting',intro:'Check your name, microphone and camera before inviting people. Live captions are optional and should only be enabled with everyone’s agreement.',steps:['Enter your name and check mic/camera.','Start a new meeting or paste an invite code to join.','Copy the invite link and share it with participants.','Use chat, notes or captions during the call.']}
  };
  const guide = guides[page];
  const header = document.querySelector('.top');
  if (header && !header.querySelector('.ux-workspace-link')) {
    const nav = header.querySelector('.topbar, nav');
    if (nav) {
      const link = document.createElement('a');
      link.className = 'ux-workspace-link';
      link.href = 'dashboard.html';
      link.textContent = '← Workspace';
      link.setAttribute('aria-label','Back to your ScreenStudio workspace');
      nav.prepend(link);
    }
  }
  if (!guide) return;
  const main = page === 'room.html' ? document.querySelector('#lobby') : document.querySelector('main');
  if (!main) return;
  const placement = page === 'room.html' ? main.parentNode : main;
  const storageKey = 'screenstudio-guide-hidden:' + page;
  const card = document.createElement('section');
  card.className = 'ux-guide';
  card.setAttribute('aria-labelledby','ux-guide-title');
  card.innerHTML = '<div class="ux-guide-copy"><p class="ux-guide-kicker">QUICK START</p><h2 id="ux-guide-title"></h2><p class="ux-guide-intro"></p><ol></ol></div><button type="button" class="ux-guide-dismiss">Hide tips</button>';
  card.querySelector('h2').textContent = guide.title;
  card.querySelector('.ux-guide-intro').textContent = guide.intro;
  guide.steps.forEach((step,index) => {
    const li = document.createElement('li');
    const number = document.createElement('b');
    number.textContent = String(index+1);
    const label = document.createElement('span');
    label.textContent = step;
    li.append(number,label);
    card.querySelector('ol').append(li);
  });
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ux-help-toggle';
  toggle.textContent = 'Show quick-start tips';
  toggle.hidden = true;
  const isHidden = (() => { try { return localStorage.getItem(storageKey) === '1'; } catch (_) { return false; } })();
  card.hidden = isHidden;
  toggle.hidden = !isHidden;
  card.querySelector('.ux-guide-dismiss').addEventListener('click',() => {
    card.hidden = true; toggle.hidden = false;
    try { localStorage.setItem(storageKey,'1'); } catch (_) {}
  });
  toggle.addEventListener('click',() => {
    card.hidden = false; toggle.hidden = true;
    try { localStorage.removeItem(storageKey); } catch (_) {}
  });
  if (page === 'room.html') {
    placement.insertBefore(toggle, main);
    placement.insertBefore(card, main);
  } else {
    main.prepend(toggle);
    main.prepend(card);
  }
  if (page === 'voice.html') {
    const transcript = document.getElementById('transcript');
    const actions = ['summary','lectureNotes','translate'].map(id => document.getElementById(id)).filter(Boolean);
    const syncActions = () => actions.forEach(button => { button.disabled = !transcript.value.trim(); });
    if (transcript) { transcript.addEventListener('input', syncActions); syncActions(); }
  }
})();
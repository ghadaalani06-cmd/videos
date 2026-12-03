(() => {
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const guides = {
    'recorder.html': {
      en:{title:'Your first recording',intro:'A quick path from setup to a saved video. Your browser will ask you to choose a screen or window when you start.',steps:['Choose Screen or Meeting mode.','Check your microphone and camera settings below.','Select what to share, then start recording.','Choose Stop and save, then download or open the editor.']},
      ar:{title:'ابدأ أول تسجيل لك',intro:'خطوات سريعة من الإعداد إلى حفظ الفيديو. سيطلب منك المتصفح اختيار شاشة أو نافذة عند البدء.',steps:['اختر وضع الشاشة أو الاجتماع.','تحقق من إعدادات الميكروفون والكاميرا أدناه.','اختر ما تريد مشاركته ثم ابدأ التسجيل.','اضغط إيقاف وحفظ، ثم نزّل التسجيل أو افتحه في المحرر.']}
    },
    'editor.html': {
      en:{title:'Edit a video in four steps',intro:'The editor works with a video file on your device. Your original file is not changed.',steps:['Open a video file to load the preview.','Play or scrub to find the section you want.','Split at the playhead, then delete the unwanted part.','Preview your result and choose Export video.']},
      ar:{title:'حرّر الفيديو في أربع خطوات',intro:'يعمل المحرر مع ملف فيديو على جهازك ولا يغيّر الملف الأصلي.',steps:['افتح ملف فيديو لعرض المعاينة.','شغّل الفيديو أو حرّك المؤشر للعثور على المقطع المطلوب.','قسّم عند موضع التشغيل ثم احذف الجزء غير المطلوب.','راجع النتيجة ثم اختر تصدير الفيديو.']}
    },
    'voice.html': {
      en:{title:'Turn audio into useful notes',intro:'You can record a voice note or upload an audio file. AI tools become available after you create or paste a transcript.',steps:['Record audio or choose an audio file.','Play it back, then select Transcribe audio.','Review and correct the transcript.','Create a summary, study pack or translation.']},
      ar:{title:'حوّل الصوت إلى ملاحظات مفيدة',intro:'يمكنك تسجيل ملاحظة صوتية أو رفع ملف صوتي. تصبح أدوات الذكاء الاصطناعي متاحة بعد إنشاء النص أو لصقه.',steps:['سجّل الصوت أو اختر ملفًا صوتيًا.','استمع إلى التسجيل ثم اختر تفريغ الصوت.','راجع النص وصحّح أي أخطاء.','أنشئ ملخصًا أو حزمة دراسية أو ترجمة.']}
    },
    'room.html': {
      en:{title:'Start a meeting',intro:'Check your name, microphone and camera before inviting people. Live captions are optional and should only be enabled with everyone’s agreement.',steps:['Enter your name and check mic/camera.','Start a new meeting or paste an invite code to join.','Copy the invite link and share it with participants.','Use chat, notes or captions during the call.']},
      ar:{title:'ابدأ اجتماعًا',intro:'تحقق من اسمك والميكروفون والكاميرا قبل دعوة الآخرين. التسميات المباشرة اختيارية ويجب تفعيلها بموافقة الجميع.',steps:['أدخل اسمك وتحقق من الميكروفون والكاميرا.','ابدأ اجتماعًا جديدًا أو الصق رمز الدعوة للانضمام.','انسخ رابط الدعوة وشاركه مع المشاركين.','استخدم الدردشة أو الملاحظات أو التسميات أثناء المكالمة.']}
    }
  };
  const guide = guides[page];
  const header = document.querySelector('.top');
  let workspaceLink = null;
  if (header && !header.querySelector('.ux-workspace-link')) {
    const nav = header.querySelector('.topbar, nav');
    if (nav) {
      workspaceLink = document.createElement('a');
      workspaceLink.className = 'ux-workspace-link';
      workspaceLink.href = 'dashboard.html';
      workspaceLink.setAttribute('aria-label','Back to your ScreenStudio workspace');
      nav.prepend(workspaceLink);
    }
  } else if (header) workspaceLink = header.querySelector('.ux-workspace-link');
  const initialArabic = document.documentElement.lang === 'ar';
  const updateWorkspace = (ar) => {
    if (workspaceLink) {
      workspaceLink.textContent = ar ? '← مساحة العمل' : '← Workspace';
      workspaceLink.setAttribute('aria-label',ar?'العودة إلى مساحة عمل ScreenStudio':'Back to your ScreenStudio workspace');
    }
  };
  updateWorkspace(initialArabic);
  if (!guide) {
    document.addEventListener('langchange',() => updateWorkspace(document.documentElement.lang === 'ar'));
    return;
  }
  const main = page === 'room.html' ? document.querySelector('#lobby') : document.querySelector('main');
  if (!main) return;
  const placement = page === 'room.html' ? main.parentNode : main;
  const storageKey = 'screenstudio-guide-hidden:' + page;
  const card = document.createElement('section');
  card.className = 'ux-guide';
  card.setAttribute('aria-labelledby','ux-guide-title');
  const copy = document.createElement('div');
  copy.className = 'ux-guide-copy';
  const kicker = document.createElement('p');
  kicker.className = 'ux-guide-kicker';
  const heading = document.createElement('h2');
  heading.id = 'ux-guide-title';
  const intro = document.createElement('p');
  intro.className = 'ux-guide-intro';
  const list = document.createElement('ol');
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'ux-guide-dismiss';
  copy.append(kicker,heading,intro,list);
  card.append(copy,dismiss);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ux-help-toggle';
  const isHidden = (() => { try { return localStorage.getItem(storageKey) === '1'; } catch (_) { return false; } })();
  card.hidden = isHidden;
  toggle.hidden = !isHidden;
  const renderGuide = (ar) => {
    const data = guide[ar?'ar':'en'];
    kicker.textContent = ar ? 'دليل البدء السريع' : 'QUICK START';
    heading.textContent = data.title;
    intro.textContent = data.intro;
    dismiss.textContent = ar ? 'إخفاء النصائح' : 'Hide tips';
    toggle.textContent = ar ? 'إظهار دليل البدء السريع' : 'Show quick-start tips';
    card.dir = ar ? 'rtl' : 'ltr';
    toggle.dir = ar ? 'rtl' : 'ltr';
    list.replaceChildren();
    data.steps.forEach((step,index) => {
      const li = document.createElement('li');
      const number = document.createElement('b');
      number.textContent = String(index+1);
      const label = document.createElement('span');
      label.textContent = step;
      li.append(number,label);
      list.append(li);
    });
    updateWorkspace(ar);
  };
  dismiss.addEventListener('click',() => {
    card.hidden = true;
    toggle.hidden = false;
    try { localStorage.setItem(storageKey,'1'); } catch (_) {}
  });
  toggle.addEventListener('click',() => {
    card.hidden = false;
    toggle.hidden = true;
    try { localStorage.removeItem(storageKey); } catch (_) {}
  });
  if (page === 'room.html') {
    placement.insertBefore(toggle,main);
    placement.insertBefore(card,main);
  } else {
    main.prepend(toggle);
    main.prepend(card);
  }
  renderGuide(initialArabic);
  document.addEventListener('langchange',() => renderGuide(document.documentElement.lang === 'ar'));
  if (page === 'voice.html') {
    const transcript = document.getElementById('transcript');
    const actions = ['summary','lectureNotes','translate'].map(id => document.getElementById(id)).filter(Boolean);
    const syncActions = () => actions.forEach(button => { button.disabled = !transcript.value.trim(); });
    if (transcript) {
      transcript.addEventListener('input',syncActions);
      syncActions();
    }
  }
})();
(() => {
  const page = location.pathname.split('/').pop();
  const dictionaries = {
    'camera.html': {
      en: ['Home','Dashboard','Screen Recorder','Meeting Room','Meetings','Video Editor','Voice Studio AI','Face Recorder','Personal video capture','Camera Studio','Record yourself with your phone or computer camera. Switch between front and rear cameras, preview your clip, and download it to your device.','Camera preview','Allow camera access to get started.','Camera is off','Enable camera','⇄ Switch camera','● Start recording','Ⅱ Pause','■ Stop & save','Turn camera off','Your browser will ask permission before camera or microphone access.','Your recording','↓ Download recording','The preview and download are available in this page until you leave or refresh. Save a copy to your device.','Camera','Default camera','Include microphone audio','Video quality','Tip: On phones, use Switch camera to change between selfie and rear cameras. If prompted, allow camera and microphone access. Use HTTPS for camera access.','Recording stays on this device unless you choose to download or share the file. Ask permission before recording other people.','HD · 720p','Full HD · 1080p','Standard · 480p'],
      ar: ['الرئيسية','لوحة التحكم','مسجّل الشاشة','غرفة الاجتماعات','الاجتماعات','محرر الفيديو','استوديو الصوت الذكي','مسجّل الوجه','تسجيل فيديو شخصي','استوديو الكاميرا','سجّل نفسك باستخدام كاميرا الهاتف أو الكمبيوتر. بدّل بين الكاميرا الأمامية والخلفية، وعاين المقطع، ثم نزّله إلى جهازك.','معاينة الكاميرا','اسمح بالوصول إلى الكاميرا للبدء.','الكاميرا متوقفة','تشغيل الكاميرا','⇄ تبديل الكاميرا','● بدء التسجيل','Ⅱ إيقاف مؤقت','■ إيقاف وحفظ','إيقاف الكاميرا','سيطلب المتصفح إذن الوصول إلى الكاميرا أو الميكروفون.','تسجيلك','↓ تنزيل التسجيل','يمكنك معاينة التسجيل وتنزيله من هذه الصفحة حتى تغادرها أو تعيد تحميلها. احفظ نسخة على جهازك.','الكاميرا','الكاميرا الافتراضية','تضمين صوت الميكروفون','جودة الفيديو','نصيحة: على الهواتف، استخدم تبديل الكاميرا للتبديل بين الأمامية والخلفية. اسمح بالوصول إلى الكاميرا والميكروفون عند الطلب. يلزم HTTPS لاستخدام الكاميرا.','يبقى التسجيل على هذا الجهاز ما لم تختر تنزيله أو مشاركته. احصل على إذن الآخرين قبل تسجيلهم.','عالي الدقة · 720p','عالي الدقة الكامل · 1080p','قياسي · 480p']
    },
    'face-recorder.html': {
      en: ['Camera Studio','Screen Recorder','Meetings','Editor','Voice Studio AI','← Dashboard','CAMERA STUDIO','Face Recorder','Capture a portrait photo or record a video with your camera.','Your camera preview','Start the camera to begin','● REC','Start camera','↻ Switch camera','◎ Take photo','● Record video','Stop recording','Camera is off.','Privacy:','Photos and videos are saved in this browser on this device. Nothing is uploaded to an account or server by this feature. Use the delete controls to remove saved captures.','Your captures','Saved locally on this device','Your photos and videos will appear here.'],
      ar: ['استوديو الكاميرا','مسجّل الشاشة','الاجتماعات','المحرر','استوديو الصوت الذكي','← لوحة التحكم','استوديو الكاميرا','مسجّل الوجه','التقط صورة شخصية أو سجّل فيديو باستخدام الكاميرا.','معاينة الكاميرا','شغّل الكاميرا للبدء','● تسجيل','تشغيل الكاميرا','↻ تبديل الكاميرا','◎ التقاط صورة','● تسجيل فيديو','إيقاف التسجيل','الكاميرا متوقفة.','الخصوصية:','تُحفظ الصور ومقاطع الفيديو في هذا المتصفح على هذا الجهاز. لا تُرفع إلى حساب أو خادم عبر هذه الميزة. استخدم أدوات الحذف لإزالة اللقطات المحفوظة.','لقطاتك','محفوظة محليًا على هذا الجهاز','ستظهر صورك ومقاطع الفيديو هنا.']
    },
    'dashboard.html': {
      en: ['Camera Studio','Sign out','YOUR CREATION WORKSPACE','Welcome to your dashboard','Choose a tool to get started.','Camera Studio','Record with your phone camera or webcam and download your clips.','Open Camera Studio →','Screen Recorder','Capture your screen, camera, and microphone.','Open recorder →','Meeting Room','Create a room, invite people, and share meeting captions.','Open meetings →','Video Editor','Trim, cut, and polish your video recordings.','Open editor →','Face Recorder','Take face photos and record camera videos. Manage captures stored on this device.','Open face recorder →'],
      ar: ['استوديو الكاميرا','تسجيل الخروج','مساحة الإبداع الخاصة بك','مرحبًا، بك في لوحة التحكم','اختر أداة للبدء.','استوديو الكاميرا','سجّل بكاميرا هاتفك أو كاميرا الويب ونزّل مقاطعك.','فتح استوديو الكاميرا ←','مسجّل الشاشة','سجّل الشاشة والكاميرا والميكروفون.','فتح المسجّل ←','غرفة الاجتماعات','أنشئ غرفة وادعُ الآخرين وشارك تسميات الاجتماع.','فتح الاجتماعات ←','محرر الفيديو','قص تسجيلات الفيديو وحسّنها.','فتح المحرر ←','مسجّل الوجه','التقط صورًا وسجّل فيديو بالكاميرا وأدر اللقطات المحفوظة على هذا الجهاز.','فتح مسجّل الوجه ←']
    }
  };
  const data = dictionaries[page];
  const button = document.getElementById('langBtn');
  if (!data || !button) return;
  const selectors = page === 'camera.html'
    ? ['.tool-nav a:nth-child(1)','.tool-nav a:nth-child(2)','.tool-nav a:nth-child(3)','.tool-nav a:nth-child(4)','.tool-nav a:nth-child(5)','.tool-nav a:nth-child(6)','.tool-nav a:nth-child(7)','.tool-nav a:nth-child(8)','.intro .eyebrow','.intro h1','.intro p','.placeholder b','.placeholder','', '#startCamera','#switchCamera','#record','#pause','#stop','#turnOff','#message','.result h2','#download','.result .hint','.field label[for="cameraSelect"]','#cameraSelect option','.switch','.field label[for="quality"]','aside .hint:nth-of-type(1)','aside .hint:nth-of-type(2)','#quality option:nth-child(1)','#quality option:nth-child(2)','#quality option:nth-child(3)']
    : page === 'face-recorder.html'
    ? ['.face-nav a:nth-child(1)','.face-nav a:nth-child(2)','.face-nav a:nth-child(3)','.face-nav a:nth-child(4)','.face-nav a:nth-child(5)','.face-nav a:nth-child(6)','.face-heading .eyebrow','.face-heading h1','.face-heading p','.face-placeholder strong','.face-placeholder small','.rec-indicator','.face-controls #start-camera','.face-controls #switch-camera','.face-controls #take-photo','.face-controls #start-record','.face-controls #stop-record','#face-status','.face-note strong','.face-note','.gallery-head h2','.gallery-head p','.gallery-empty']
    : ['.dash-actions a','.dash-actions #logoutBtn','.dash-head .eyebrow','#welcome','#sub','.dash-card:nth-child(1) h2','.dash-card:nth-child(1) p','.dash-card:nth-child(1) .dash-open','.dash-card:nth-child(2) h2','.dash-card:nth-child(2) p','.dash-card:nth-child(2) .dash-open','.dash-card:nth-child(3) h2','.dash-card:nth-child(3) p','.dash-card:nth-child(3) .dash-open','.dash-card:nth-child(4) h2','.dash-card:nth-child(4) p','.dash-card:nth-child(4) .dash-open','.dash-card:nth-child(5) h2','.dash-card:nth-child(5) p','.dash-card:nth-child(5) .dash-open'];
  const originals = selectors.map(s => s ? document.querySelector(s)?.textContent : null);
  function apply(lang) {
    const values = data[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (page === 'camera.html') {
      document.title = lang === 'ar' ? 'استوديو الكاميرا · ScreenStudio' : 'Camera Studio · ScreenStudio';
      clean.setAttribute('aria-label', lang === 'ar' ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic');
    }
    selectors.forEach((sel,i) => {
      if (!sel) return;
      const el = document.querySelector(sel);
      if (el) {
        if (page === 'camera.html' && sel === '#cameraSelect option') el.textContent = values[i];
        else if (page === 'camera.html' && sel === '.placeholder') el.innerHTML = '<b>'+values[i-1]+'</b>'+values[i];
        else if (page === 'camera.html' && sel === '.switch') el.lastChild.textContent = ' '+values[i];
        else if (page === 'camera.html' && sel.startsWith('aside .hint')) el.textContent = values[i];
        else if (page === 'face-recorder.html' && sel === '.face-note') el.innerHTML = '<strong>'+values[i-1]+'</strong> '+values[i];
        else el.textContent = values[i];
      }
    });
    clean.textContent = lang === 'ar' ? 'English' : 'العربية';
    try { localStorage.setItem('lang',lang); } catch (_) {}
    document.dispatchEvent(new Event('langchange'));
    if (page === 'dashboard.html') {
      const welcome = document.getElementById('welcome');
      if (welcome.dataset.userName) welcome.textContent = lang === 'ar' ? 'مرحبًا، '+welcome.dataset.userName : 'Welcome, '+welcome.dataset.userName;
    }
  }
  const initial = (()=>{try{return localStorage.getItem('lang')||((navigator.language||'').toLowerCase().startsWith('ar')?'ar':'en')}catch(_){return 'en'}})();
  // Remove any older page-specific toggle handlers before installing one consistent language switch.
  const clean = button.cloneNode(true); button.replaceWith(clean);
  clean.addEventListener('click',()=>apply(document.documentElement.lang === 'ar' ? 'en':'ar'));
  if (page === 'dashboard.html') {
    const welcome = document.getElementById('welcome');
    const text = welcome.textContent;
    const name = text.startsWith('Welcome, ') ? text.slice(9) : '';
    if (name) welcome.dataset.userName = name;
  }
  apply(initial);
})();

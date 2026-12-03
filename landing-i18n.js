(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const original = new Map();
  const remember = (selector) => $$(selector).forEach((el) => {
    if (!original.has(el)) original.set(el, el.innerHTML);
  });
  const selectors = [
    '.site-nav .nav-links a', '.hero-copy .eyebrow', '.hero h1', '.hero-sub',
    '.hero-actions a', '.trust-line', '.window-top>span', '.preview-heading small',
    '.preview-heading strong', '.screen-toolbar span:first-child', '.art-caption',
    '.preview-controls span:nth-child(2)', '.float-card.transcript b',
    '.float-card.transcript small', '.float-card.edit-float b', '.float-card.edit-float small',
    '.quick-strip a b', '.quick-strip a small', '.features .eyebrow',
    '.features .section-heading h2', '.features .section-heading>p',
    '.feature-card h3', '.feature-card p', '.feature-card a',
    '.steps-inner .eyebrow', '.steps-inner h2', '.steps-intro', '.steps-inner .button',
    '.step h3', '.step p', '.faq .eyebrow', '.faq .section-heading h2',
    '.faq summary', '.faq details p', '.final-cta .eyebrow', '.final-cta h2',
    '.final-cta p', '.final-cta .button', '.site-footer>p',
    '.site-footer>div a', '.site-footer>small'
  ];
  selectors.forEach(remember);
  const ar = {
    '.site-nav .nav-links a':['المزايا','استوديو الصوت الذكي','كيف يعمل','الأسئلة الشائعة','تسجيل الدخول','إنشاء حساب'],
    '.hero-copy .eyebrow':'مساحة واحدة لكل إبداعاتك',
    '.hero h1':'اجعل كل لحظة<br><span>تستحق التسجيل.</span>',
    '.hero-sub':'سجّل شاشتك، واجمع الأشخاص، ووثّق المحادثات، وحسّن فيديوهاتك — كل ذلك في مساحة عمل واحدة سهلة.',
    '.hero-actions a[href="auth.html?mode=signup"]':'ابدأ مجانًا',
    '.hero-actions a[href="voice.html"]':'جرّب استوديو الصوت الذكي',
    '.hero-actions a[href="room.html"]':'اجتمع مع الآخرين',
    '.hero-actions a[href="camera.html"]':'استوديو الكاميرا',
    '.trust-line':'✓ بلا علامة مائية　 ✓ بلا حد زمني للتسجيل　 ✓ ملفاتك تبقى لك',
    '.window-top>span':'مساحة عملك',
    '.preview-heading small':'مساحة العمل / التسجيل',
    '.preview-heading strong':'كل شيء جاهز عندما تكون مستعدًا.',
    '.screen-toolbar span:first-child':'معاينة مباشرة',
    '.art-caption':'أفكارك تتحول إلى واقع.',
    '.preview-controls span:nth-child(2)':'الشاشة والميكروفون',
    '.float-card.transcript b':'تفريغ مباشر للكلام',
    '.float-card.transcript small':'تُكتب الكلمات أثناء حديثك',
    '.float-card.edit-float b':'محرر الفيديو',
    '.float-card.edit-float small':'أنجز اللمسات الأخيرة',
    '.quick-strip a b':['مسجّل الشاشة','استوديو الكاميرا','مسجّل الاجتماعات','غرفة الاجتماعات','استوديو الصوت الذكي','محرر الفيديو'],
    '.quick-strip a small':['سجّل الشاشة والكاميرا','سجّل بالهاتف أو كاميرا الويب','احتفظ باللحظات المهمة','اجتمع وشارك النص المباشر','فرّغ التسجيلات ولخّصها وذاكر','حسّن تسجيلاتك'],
    '.features .eyebrow':'مساحة واحدة. إمكانات أكثر.',
    '.features .section-heading h2':'كل ما تحتاج إليه<br><span>للتسجيل والتواصل.</span>',
    '.features .section-heading>p':'من أول تسجيل وحتى التعديل النهائي، ستجد الأدوات التي تحتاجها في مكان واحد.',
    '.feature-card h3':['تسجيل الشاشة بسهولة','تواصل وجهًا لوجه','لا تفوّت أي كلمة','استوديو الصوت بالذكاء الاصطناعي','أضف لمستك الخاصة'],
    '.feature-card p':['سجّل علامة تبويب أو نافذة أو الشاشة بالكامل. أضف الكاميرا والميكروفون عندما تريد حضورًا شخصيًا أكثر.','أنشئ غرفة، وادعُ الآخرين، وابقَ على تواصل باستخدام أدوات الاجتماعات المدمجة.','استخدم التفريغ المباشر للكلام لتسهيل متابعة المحادثات ومراجعتها. احصل على موافقة المشاركين قبل مشاركة كلامهم.','حوّل المحاضرات والتسجيلات الصوتية إلى نصوص وملخصات واضحة وملاحظات دراسية ومفاهيم أساسية واختبارات للمراجعة.','افتح تسجيلك في محرر الفيديو وحوّله إلى عمل جاهز للمشاركة.'],
    '.feature-card a':['افتح المسجّل ←','افتح غرفة الاجتماع ←','استكشف الاجتماعات ←','افتح استوديو الصوت الذكي ←','افتح محرر الفيديو ←'],
    '.steps-inner .eyebrow':'ابدأ بخطوات بسيطة',
    '.steps-inner h2':'من الفكرة إلى<br><span>الفيديو النهائي.</span>',
    '.steps-intro':'لا إعدادات معقدة. اختر الأداة وابدأ العمل مباشرة.',
    '.steps-inner .button':'أنشئ أول تسجيل لك ←',
    '.step h3':['اختر مساحة العمل','سجّل ما يهمك','راجع وحسّن'],
    '.step p':['ابدأ تسجيل الشاشة، أو افتح اجتماعًا، أو انتقل إلى المحرر.','اختر الشاشة ومصادر الصوت، ثم ابدأ عندما تكون مستعدًا.','عاين التسجيل، واحفظ الملف، وعدّله ليصبح جاهزًا للمشاركة.'],
    '.faq .eyebrow':'معلومات تهمك',
    '.faq .section-heading h2':'أسئلة <span>وأجوبة.</span>',
    '.faq summary':['هل مسجّل الشاشة مجاني؟','هل يمكنني تسجيل الميكروفون والشاشة؟','هل يمكنني عقد اجتماعات مع تفريغ مباشر؟','أين تُحفظ تسجيلاتي؟'],
    '.faq details p':['التطبيق مصمم للتسجيل مجانًا دون علامة مائية أو حد زمني مفروض. قد تؤثر إمكانات المتصفح والجهاز في بعض الميزات.','نعم. اختر الشاشة والميكروفون والكاميرا المتاحة قبل التسجيل. سيطلب المتصفح الأذونات اللازمة.','نعم. افتح غرفة اجتماع وفعّل التفريغ المباشر إذا كان مدعومًا. تأكد من علم الجميع وموافقتهم قبل مشاركة كلامهم.','تُعالج التسجيلات في متصفحك. نزّل كل تسجيل أو احفظه على جهازك للاحتفاظ بنسخة.'],
    '.final-cta .eyebrow':'جاهز عندما تكون أنت جاهزًا',
    '.final-cta h2':'تسجيلك الرائع القادم<br>يبدأ <span>من هنا.</span>',
    '.final-cta p':'افتح مساحة العمل وابدأ بتحويل فكرتك التالية إلى واقع.',
    '.final-cta .button':'ابدأ التسجيل ←',
    '.site-footer>p':'سجّل. اجتمع. أبدع.',
    '.site-footer>div a':['المسجّل','استوديو الكاميرا','الاجتماعات','استوديو الصوت الذكي','المحرر'],
    '.site-footer>small':'صُمّم من أجل فكرتك القادمة.'
  };
  function apply(lang) {
    const isArabic = lang === 'ar';
    document.documentElement.lang = isArabic ? 'ar' : 'en';
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
    if (isArabic) {
      for (const [selector, value] of Object.entries(ar)) {
        const els = $$(selector);
        if (Array.isArray(value)) els.forEach((el, i) => { if (value[i] !== undefined) el.innerHTML = value[i]; });
        else if (els[0]) els[0].innerHTML = value;
      }
      $('.hero-actions a[href*="room.html"]').forEach((el) => { el.textContent = 'اجتمع مع الآخرين'; });
      $('.hero-actions a[href*="camera.html"]').forEach((el) => { el.textContent = 'استوديو الكاميرا'; });
      $('.quick-strip a[href*="room.html"] b').forEach((el) => { el.textContent = 'غرفة الاجتماعات'; });
      $('.quick-strip a[href*="camera.html"] b').forEach((el) => { el.textContent = 'استوديو الكاميرا'; });
      $('.quick-strip a[href*="room.html"] small').forEach((el) => { el.textContent = 'اجتمع وشارك النص المباشر'; });
      $('.quick-strip a[href*="camera.html"] small').forEach((el) => { el.textContent = 'سجّل بالهاتف أو كاميرا الويب'; });
      document.title = 'ScreenStudio — سجّل، اجتمع، أبدع';
      $('meta[name="description"]').content = 'سجّل شاشتك، واعقد الاجتماعات، وحرّر الفيديوهات في مساحة عمل واحدة.';
    } else {
      for (const [el, html] of original) el.innerHTML = html;
      document.title = 'Screen Recorder — Capture. Meet. Create.';
      $('meta[name="description"]').content = 'Record your screen, host meetings with live transcripts, summarize lectures with AI, and edit videos in one simple workspace.';
    }
    const btn = $('#langToggle');
    btn.textContent = isArabic ? 'English' : 'العربية';
    btn.setAttribute('aria-label', isArabic ? 'Switch to English' : 'التبديل إلى العربية');
    try { localStorage.setItem('lang', lang); } catch (_) {}
    document.dispatchEvent(new CustomEvent('landinglanguagechange', { detail: { lang } }));
  }
  const btn = $('#langToggle');
  let initial = 'en';
  try { initial = localStorage.getItem('lang') || ((navigator.language || '').toLowerCase().startsWith('ar') ? 'ar' : 'en'); } catch (_) {}
  apply(initial);
  btn.addEventListener('click', () => apply(document.documentElement.lang === 'ar' ? 'en' : 'ar'));
})();

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const protectedPages = new Set(['dashboard.html','recorder.html','room.html','editor.html','meet.html','voice.html','cloud-recordings.html']);
const page = location.pathname.split('/').pop() || 'index.html';
if (protectedPages.has(page)) {
  const cfg = window.SCREENSTUDIO_SUPABASE || {};
  const loginUrl = 'auth.html?next=' + encodeURIComponent(page);
  if (!cfg.url || !cfg.anonKey) {
    location.replace(loginUrl);
  } else {
    const supabase = createClient(cfg.url, cfg.anonKey);
    supabase.auth.getSession().then(({ data, error }) => {
      if (error || !data.session) location.replace(loginUrl);
    });
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') location.replace('auth.html');
    });
  }
}

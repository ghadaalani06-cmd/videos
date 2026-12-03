import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.SCREENSTUDIO_SUPABASE || {};
const supabase = config.url && config.anonKey ? createClient(config.url, config.anonKey) : null;
const BUCKET = 'recordings';
const AUTO_SAVE_KEY = 'screenstudio-cloud-auto-save';
const $ = (id) => document.getElementById(id);

async function getUser() {
  if (!supabase) throw new Error('Cloud storage is not configured.');
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session?.user) throw new Error('Please sign in to use cloud recordings.');
  return session.user;
}

function showStatus(message, isError = false) {
  const node = $('cloudStatus');
  if (node) {
    node.textContent = message;
    node.style.color = isError ? '#ff8b8b' : 'inherit';
  }
}

function safeName(name) {
  return String(name || 'recording').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 90);
}

async function uploadRecording(blob) {
  if (!(blob instanceof Blob) || !blob.size) throw new Error('No finished recording is available to upload.');
  const user = await getUser();
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const filename = `recording-${new Date().toISOString().replace(/[:.]/g, '-') }.${ext}`;
  const path = `${user.id}/${crypto.randomUUID()}-${safeName(filename)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type || 'video/webm',
    upsert: false,
    cacheControl: '3600'
  });
  if (error) throw error;
  return path;
}

async function initRecorderSave() {
  const download = $('download');
  if (!download) return;
  const actions = download.parentElement || $('result');
  if (!actions || $('saveCloud')) return;

  const preference = document.createElement('label');
  preference.style.display = 'flex';
  preference.style.alignItems = 'center';
  preference.style.gap = '8px';
  preference.style.marginTop = '10px';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = localStorage.getItem(AUTO_SAVE_KEY) === 'true';
  checkbox.id = 'autoSaveCloud';
  const preferenceText = document.createElement('span');
  preferenceText.textContent = 'Automatically save finished recordings to my private cloud library';
  preference.append(checkbox, preferenceText);
  actions.appendChild(preference);
  checkbox.addEventListener('change', () => {
    localStorage.setItem(AUTO_SAVE_KEY, String(checkbox.checked));
    showStatus(checkbox.checked
      ? 'Automatic cloud saving is on for future recordings.'
      : 'Automatic cloud saving is off. You can still save recordings manually.');
  });

  const button = document.createElement('button');
  button.id = 'saveCloud';
  button.type = 'button';
  button.className = download.className || 'ghost';
  button.textContent = 'Save to cloud';
  button.style.marginInlineStart = '10px';
  actions.appendChild(button);

  const status = document.createElement('p');
  status.id = 'cloudStatus';
  status.setAttribute('role', 'status');
  actions.appendChild(status);

  let uploading = false;
  const save = async (blob, automatic = false) => {
    if (uploading) return;
    uploading = true;
    button.disabled = true;
    checkbox.disabled = true;
    showStatus(automatic ? 'Automatically uploading your recording…' : 'Uploading recording…');
    try {
      await uploadRecording(blob);
      showStatus('Saved securely. Open My Cloud Recordings to play or download it.');
    } catch (error) {
      showStatus(error.message || 'Could not upload recording.', true);
    } finally {
      uploading = false;
      button.disabled = false;
      checkbox.disabled = false;
    }
  };

  button.addEventListener('click', () => save(window.SCREENSTUDIO_LAST_RECORDING));
  window.addEventListener('screenstudio:recording-ready', (event) => {
    if (checkbox.checked) save(window.SCREENSTUDIO_LAST_RECORDING, true);
  });
}

async function initLibrary() {
  const list = $('recordingsList');
  if (!list) return;
  try {
    const user = await getUser();
    const { data, error } = await supabase.storage.from(BUCKET).list(user.id, {
      limit: 100, sortBy: { column: 'created_at', order: 'desc' }
    });
    if (error) throw error;
    const files = (data || []).filter(item => item.name && !item.name.endsWith('/'));
    if (!files.length) {
      list.textContent = 'No cloud recordings yet. Save a recording from the Screen Recorder.';
      return;
    }
    list.replaceChildren();
    for (const file of files) {
      const path = `${user.id}/${file.name}`;
      const card = document.createElement('article');
      card.className = 'recording-card';
      const title = document.createElement('h2');
      title.textContent = file.name.replace(/^[0-9a-f-]{36}-/, '');
      const meta = document.createElement('p');
      meta.textContent = file.created_at ? new Date(file.created_at).toLocaleString() : 'Cloud recording';
      const actions = document.createElement('div');
      actions.className = 'actions';
      const play = document.createElement('button');
      play.textContent = 'Play / open';
      play.addEventListener('click', async () => {
        const { data: signed, error: signError } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
        if (signError) { showStatus(signError.message, true); return; }
        window.open(signed.signedUrl, '_blank', 'noopener');
      });
      const remove = document.createElement('button');
      remove.textContent = 'Delete';
      remove.addEventListener('click', async () => {
        if (!confirm('Delete this cloud recording permanently?')) return;
        remove.disabled = true;
        const { error: deleteError } = await supabase.storage.from(BUCKET).remove([path]);
        if (deleteError) { showStatus(deleteError.message, true); remove.disabled = false; return; }
        card.remove();
        showStatus('Recording deleted.');
      });
      actions.append(play, remove);
      card.append(title, meta, actions);
      list.append(card);
    }
  } catch (error) {
    list.textContent = error.message || 'Could not load cloud recordings.';
  }
}

if (location.pathname.endsWith('cloud-recordings.html')) {
  initLibrary();
} else {
  initRecorderSave();
}

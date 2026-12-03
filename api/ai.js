const OPENAI_URL = 'https://api.openai.com/v1';
const GROQ_URL = 'https://api.groq.com/openai/v1';

// Per-instance guardrail. Configure provider spend limits as well; serverless instances
// do not share memory, so production-wide quotas should use a shared rate-limit store.
const requestWindows = new Map();
function allowRequest(userId) {
  const now = Date.now(), current = requestWindows.get(userId);
  if (!current || now - current.start >= 60000) {
    requestWindows.set(userId, { start: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= 12;
}
async function authenticate(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey || token.length > 4096) throw new Error('Server Supabase authentication environment variables are missing');
  const response = await fetch(url.replace(/\/$/, '') + '/auth/v1/user', {
    headers: { apikey: anonKey, Authorization: 'Bearer ' + token }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user && user.id ? user : null;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let user;
  try { user = await authenticate(req); }
  catch (error) {
    console.error('AI auth configuration error:', error.message);
    return res.status(503).json({ error: 'AI authentication is temporarily unavailable.' });
  }
  if (!user) return res.status(401).json({ error: 'Please sign in to use AI features.' });
  if (!allowRequest(user.id)) return res.status(429).json({ error: 'You have reached the short-term AI request limit. Please wait a minute and try again.' });

  const useGroq = Boolean(process.env.GROQ_API_KEY);
  const key = useGroq ? process.env.GROQ_API_KEY : process.env.OPENAI_API_KEY;
  const apiUrl = useGroq ? GROQ_URL : OPENAI_URL;
  if (!key) return res.status(503).json({ error: 'AI is not configured. Add GROQ_API_KEY or OPENAI_API_KEY to your hosting environment.' });

  try {
    const body = req.body || {};
    const action = body.action;
    if (action === 'transcribe') {
      if (typeof body.audio !== 'string' || body.audio.length > 24 * 1024 * 1024) {
        return res.status(400).json({ error: 'Audio is missing or too large. Try a shorter recording or split it into smaller parts.' });
      }
      const bytes = Buffer.from(body.audio, 'base64');
      if (!bytes.length || bytes.length > 18 * 1024 * 1024) return res.status(400).json({ error: 'Invalid or oversized audio.' });
      const mime = String(body.mimeType || 'audio/webm').split(';')[0];
      const allowed = new Set(['audio/webm','audio/mp4','audio/wav','audio/mpeg','audio/ogg']);
      if (!allowed.has(mime)) return res.status(400).json({ error: 'Unsupported audio format.' });
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('wav') ? 'wav' : mime.includes('mpeg') ? 'mp3' : mime.includes('ogg') ? 'ogg' : 'webm';
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: mime }), 'recording.' + ext);
      form.append('model', useGroq ? (process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo') : 'whisper-1');
      form.append('response_format', 'json');
      const r = await fetch(apiUrl + '/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form });
      const data = await r.json();
      if (!r.ok) return res.status(502).json({ error: data.error?.message || 'Transcription provider failed.' });
      return res.status(200).json({ text: data.text || '' });
    }
    if (action === 'summarize' || action === 'translate' || action === 'lecture-notes') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 60000) return res.status(400).json({ error: 'Text is required and must be under 60,000 characters.' });
      let instruction;
      if (action === 'lecture-notes') {
        instruction = 'Create accurate beginner-friendly lecture notes using only the transcript. Include overview, topics, key concepts, step-by-step explanations, examples present in the transcript, revision points, five quiz questions with answers, and a five-minute revision sheet. Do not invent details.';
      } else if (action === 'summarize') {
        instruction = 'Summarize this transcript clearly. Include a short overview, key points, important terms, and action items when present. Do not invent details.';
      } else {
        const language = typeof body.language === 'string' ? body.language.slice(0, 40) : 'English';
        instruction = 'Translate the following text into ' + language + '. Preserve meaning, names, and formatting.';
      }
      const model = useGroq ? (process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-20b') : 'gpt-4o-mini';
      const r = await fetch(apiUrl + '/chat/completions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'system', content: instruction }, { role: 'user', content: text }] })
      });
      const data = await r.json();
      if (!r.ok) return res.status(502).json({ error: data.error?.message || 'AI provider failed.' });
      return res.status(200).json({ text: data.choices?.[0]?.message?.content || '' });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('ScreenStudio AI request failed:', error);
    return res.status(500).json({ error: 'The AI request could not be completed.' });
  }
};

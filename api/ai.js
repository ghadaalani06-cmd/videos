const OPENAI_URL = 'https://api.openai.com/v1';
const GROQ_URL = 'https://api.groq.com/openai/v1';

// Best-effort per-instance throttling. For durable cross-instance quotas, use a
// database-backed usage table or a managed rate limiter before public launch.
const windows = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 8;
// Vercel serverless request bodies are limited; keep base64 payloads below that ceiling.\nconst MAX_AUDIO_BYTES = 3 * 1024 * 1024;

function rateLimit(userId) {
  const now = Date.now();
  const current = (windows.get(userId) || []).filter(t => now - t < WINDOW_MS);
  if (current.length >= MAX_REQUESTS_PER_WINDOW) return false;
  current.push(now);
  windows.set(userId, current);
  if (windows.size > 5000) {
    for (const [key, hits] of windows) {
      if (!hits.length || now - hits[hits.length - 1] >= WINDOW_MS) windows.delete(key);
    }
  }
  return true;
}

function jsonError(res, status, error) {
  return res.status(status).json({ error });
}

async function authenticate(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  if (!token || token.length > 8192) return null;

  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) throw new Error('Supabase server environment is not configured');

  const response = await fetch(supabaseUrl.replace(/\/$/, '') + '/auth/v1/user', {
    headers: { apikey: anonKey, Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user && typeof user.id === 'string' ? user : null;
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients still require a valid user token
  const configured = (process.env.AI_ALLOWED_ORIGINS || '')
    .split(',').map(x => x.trim()).filter(Boolean);
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const protocol = req.headers['x-forwarded-proto'] || 'https';
  const sameOrigin = host ? protocol + '://' + host : '';
  return origin === sameOrigin || configured.includes(origin);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return jsonError(res, 405, 'Method not allowed');
  }
  if (!originAllowed(req)) return jsonError(res, 403, 'Origin not allowed');

  let user;
  try {
    user = await authenticate(req);
  } catch (error) {
    console.error('AI authentication configuration/error:', error.message);
    return jsonError(res, 503, 'Authentication service is temporarily unavailable.');
  }
  if (!user) return jsonError(res, 401, 'Please sign in to use Voice Studio.');
  if (!rateLimit(user.id)) {
    res.setHeader('Retry-After', '60');
    return jsonError(res, 429, 'Too many AI requests. Please wait a minute and try again.');
  }

  const useGroq = Boolean(process.env.GROQ_API_KEY);
  const key = useGroq ? process.env.GROQ_API_KEY : process.env.OPENAI_API_KEY;
  const apiUrl = useGroq ? GROQ_URL : OPENAI_URL;
  if (!key) return jsonError(res, 503, 'AI is not configured. Add a server-side AI provider key.');

  try {
    const body = req.body || {};
    const action = body.action;

    if (action === 'transcribe') {
      if (typeof body.audio !== 'string' || body.audio.length > 4 / 3 * MAX_AUDIO_BYTES + 8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(body.audio)) {
        return jsonError(res, 400, 'Audio is missing or too large. Choose a recording under 3 MB.');
      }
      const bytes = Buffer.from(body.audio, 'base64');
      if (!bytes.length || bytes.length > MAX_AUDIO_BYTES) return jsonError(res, 400, 'Audio is empty or too large.');
      const allowedMimes = new Set(['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg', 'audio/ogg']);
      const mime = String(body.mimeType || 'audio/webm').split(';')[0].toLowerCase();
      if (!allowedMimes.has(mime)) return jsonError(res, 400, 'Unsupported audio format.');

      const ext = mime === 'audio/mp4' ? 'm4a' : mime === 'audio/wav' ? 'wav'
        : mime === 'audio/mpeg' ? 'mp3' : mime === 'audio/ogg' ? 'ogg' : 'webm';
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: mime }), 'recording.' + ext);
      form.append('model', useGroq ? (process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo') : 'whisper-1');
      form.append('response_format', 'json');

      const r = await fetch(apiUrl + '/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key },
        body: form,
        signal: AbortSignal.timeout(120000)
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        console.error('Transcription provider error:', r.status, data.error?.message || 'unknown');
        return jsonError(res, 502, 'Transcription provider could not process this recording.');
      }
      return res.status(200).json({ text: data.text || '' });
    }

    if (action === 'summarize' || action === 'translate' || action === 'lecture-notes') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 30000) return jsonError(res, 400, 'Text is required and must be under 30,000 characters.');
      let instruction;
      if (action === 'lecture-notes') {
        instruction = `You are an expert tutor who turns lecture transcripts into accurate, beginner-friendly study materials.
Use only information supported by the transcript. If something is unclear or missing, say so rather than inventing facts.
Format the answer in Markdown with these sections:
# Lecture overview
# Topics covered
# Key concepts and definitions
# Step-by-step explanations
# Examples from the lecture
# Important points to remember
# Quick quiz
# 5-minute revision sheet
Do not claim that the notes include content that is absent from the transcript.`;
      } else if (action === 'summarize') {
        instruction = 'Summarize this transcript clearly. Include a short overview, key points, important terms, and action items when present. Do not invent details.';
      } else {
        const language = typeof body.language === 'string' ? body.language.slice(0, 40) : 'English';
        instruction = 'Translate the following text into ' + language + '. Preserve meaning, names, and formatting.';
      }
      const model = useGroq ? (process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-20b') : 'gpt-4o-mini';
      const r = await fetch(apiUrl + '/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0.2, messages: [
          { role: 'system', content: instruction },
          { role: 'user', content: text }
        ] }),
        signal: AbortSignal.timeout(90000)
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        console.error('AI provider error:', r.status, data.error?.message || 'unknown');
        return jsonError(res, 502, 'The AI provider could not complete this request.');
      }
      return res.status(200).json({ text: data.choices?.[0]?.message?.content || '' });
    }
    return jsonError(res, 400, 'Unknown action.');
  } catch (error) {
    console.error('Voice Studio AI error:', error.message);
    return jsonError(res, 500, 'The AI request could not be completed. Please try again.');
  }
};

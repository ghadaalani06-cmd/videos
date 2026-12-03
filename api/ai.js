const OPENAI_URL = 'https://api.openai.com/v1';
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI is not configured yet. Add OPENAI_API_KEY in your Vercel project environment variables.' });
  try {
    const body = req.body || {};
    const action = body.action;
    if (action === 'transcribe') {
      if (typeof body.audio !== 'string' || body.audio.length > 24 * 1024 * 1024) return res.status(400).json({ error: 'Audio is missing or too large (maximum 18 MB).' });
      const bytes = Buffer.from(body.audio, 'base64');
      const mime = String(body.mimeType || 'audio/webm').split(';')[0];
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('wav') ? 'wav' : mime.includes('mpeg') ? 'mp3' : 'webm';
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: mime }), 'recording.' + ext);
      form.append('model', 'whisper-1');
      form.append('response_format', 'json');
      const r = await fetch(OPENAI_URL + '/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.error?.message || 'Transcription failed.' });
      return res.status(200).json({ text: data.text || '' });
    }
    if (action === 'summarize' || action === 'translate') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 60000) return res.status(400).json({ error: 'Text is required and must be under 60,000 characters.' });
      const instruction = action === 'summarize'
        ? 'Summarize this transcript clearly. Include a short overview, key points, decisions, and action items when present. Do not invent details.'
        : 'Translate the following text into ' + String(body.language || 'English').slice(0, 40) + '. Preserve meaning, names, and formatting.';
      const r = await fetch(OPENAI_URL + '/chat/completions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, messages: [{ role: 'system', content: instruction }, { role: 'user', content: text }] })
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.error?.message || 'AI request failed.' });
      return res.status(200).json({ text: data.choices?.[0]?.message?.content || '' });
    }
    return res.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    return res.status(500).json({ error: 'The AI request could not be completed. Please try again.' });
  }
};
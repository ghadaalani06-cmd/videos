const OPENAI_URL = 'https://api.openai.com/v1';
const GROQ_URL = 'https://api.groq.com/openai/v1';

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Prefer Groq when GROQ_API_KEY is configured; otherwise retain OpenAI support.
  const useGroq = Boolean(process.env.GROQ_API_KEY);
  const key = useGroq ? process.env.GROQ_API_KEY : process.env.OPENAI_API_KEY;
  const apiUrl = useGroq ? GROQ_URL : OPENAI_URL;
  if (!key) {
    return res.status(503).json({
      error: 'AI is not configured. Add GROQ_API_KEY (recommended) or OPENAI_API_KEY to your hosting environment variables.'
    });
  }

  try {
    const body = req.body || {};
    const action = body.action;

    if (action === 'transcribe') {
      if (typeof body.audio !== 'string' || body.audio.length > 24 * 1024 * 1024) {
        return res.status(400).json({ error: 'Audio is missing or too large. Try a shorter recording or split the lecture into smaller parts.' });
      }

      const bytes = Buffer.from(body.audio, 'base64');
      const mime = String(body.mimeType || 'audio/webm').split(';')[0];
      const ext = mime.includes('mp4') ? 'm4a'
        : mime.includes('wav') ? 'wav'
        : mime.includes('mpeg') ? 'mp3'
        : mime.includes('ogg') ? 'ogg'
        : 'webm';

      const form = new FormData();
      form.append('file', new Blob([bytes], { type: mime }), 'recording.' + ext);
      form.append('model', useGroq ? (process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo') : 'whisper-1');
      form.append('response_format', 'json');

      const r = await fetch(apiUrl + '/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key },
        body: form
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.error?.message || 'Transcription failed.' });
      return res.status(200).json({ text: data.text || '' });
    }

    if (action === 'summarize' || action === 'translate' || action === 'lecture-notes') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 60000) {
        return res.status(400).json({ error: 'Text is required and must be under 60,000 characters. Split a longer lecture into sections.' });
      }

      let instruction;
      if (action === 'lecture-notes') {
        instruction = `You are an expert tutor who turns lecture transcripts into accurate, beginner-friendly study materials.
Use only information supported by the transcript. If something is unclear or missing, say so rather than inventing facts.
Format the answer in Markdown with these sections:
# Lecture overview
Summarize the main subject and learning goal in a short paragraph.
# Topics covered
List the topics in the order they appear.
# Key concepts and definitions
Explain important terms in simple language.
# Step-by-step explanations
Explain processes or difficult ideas in numbered steps where useful.
# Examples from the lecture
Include code examples only when code is actually discussed. Preserve code accurately.
# Important points to remember
Give concise revision bullets.
# Quick quiz
Write five questions and provide an answer key after them.
# 5-minute revision sheet
Finish with the most important facts to review before an exam.
Do not claim that the notes include content that is absent from the transcript.`;
      } else if (action === 'summarize') {
        instruction = 'Summarize this transcript clearly. Include a short overview, key points, important terms, and action items when present. Do not invent details.';
      } else {
        instruction = 'Translate the following text into ' + String(body.language || 'English').slice(0, 40) + '. Preserve meaning, names, and formatting.';
      }

      if (action !== 'translate' && String(body.outputLanguage || '').toLowerCase().startsWith('ar')) {\n        instruction += '\\n\\nWrite the entire response in clear, natural Arabic. Keep technical terms in Arabic and include the English term in parentheses when useful.';\n      }\n\n      const model = useGroq
        ? (process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-20b')
        : 'gpt-4o-mini';

      const r = await fetch(apiUrl + '/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: instruction },
            { role: 'user', content: text }
          ]
        })
      });
      const data = await r.json();
      if (!r.ok) return res.status(r.status).json({ error: data.error?.message || 'AI request failed.' });
      return res.status(200).json({ text: data.choices?.[0]?.message?.content || '' });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Voice Studio AI error:', error);
    return res.status(500).json({ error: 'The AI request could not be completed. Check the API configuration and try again.' });
  }
};
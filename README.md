# Screen Recorder – web app with meeting rooms
Recorder, video editor and meeting rooms. One small Node.js server (no dependencies) serves the app and connects people in meetings.

## Run it on your computer
    node server.js
then open http://localhost:8080 in Chrome or Edge. Open the same address in a second tab to try a meeting.
(Camera, microphone and screen capture need HTTPS or localhost.)

## Voice Studio: AI transcription and lecture notes

The Voice Studio is available at `/voice.html`. It supports microphone recording, audio upload, transcription, summaries, translation, and an AI-generated lecture study pack with:
- Lecture overview and ordered topics
- Key concepts and simple definitions
- Step-by-step explanations
- Examples (including code when present in the transcript)
- Revision points and a five-question quiz

For AI requests, deploy on Vercel (the repository includes `api/ai.js` and `vercel.json`) and add one of these environment variables in Project Settings → Environment Variables:

- `GROQ_API_KEY` (recommended): uses Groq Whisper for transcription and GPT-OSS 20B for study notes, summaries, and translation.
- `OPENAI_API_KEY` (alternative): retains the existing OpenAI transcription and chat-completion integration.

Optional Groq model overrides:
- `GROQ_TRANSCRIPTION_MODEL` (default: `whisper-large-v3-turbo`)
- `GROQ_TEXT_MODEL` (default: `openai/gpt-oss-20b`)

Get a Groq key at https://console.groq.com/keys. Keep API keys on the server as environment variables; never add them to browser JavaScript or commit them to Git.

The free Groq plan has usage limits and may change. Large audio uploads can also exceed hosting request-body limits. For long lectures, split recordings into shorter audio files and transcribe them one at a time, then combine their transcripts for a course-wide study pack. Audio is sent to the selected provider only when the user starts transcription.

## Put it online so other people can join your meetings
You need a host that runs Node.js and gives you HTTPS (Render, Railway, Fly.io, a VPS...). Upload this folder, set the start command to `node server.js` (or `npm start`) and open the address it gives you. A Dockerfile is included. For the AI Voice Studio API route, use the included Vercel configuration or add an equivalent serverless route on your host.
### Easiest free option: Render
1. Put this folder in a GitHub repository.
2. Create a free account at render.com (no card needed), choose New > Blueprint and pick the repository. `render.yaml` is included.
3. When it finishes, Render shows an address like https://screen-recorder-meet.onrender.com. Open /room.html on it, or paste the address into the extension's "Server address" box.
Free Render services sleep when idle, so the first visit can take about a minute. Open the address a minute before a meeting.
- Video and audio go directly between people. The server only relays connection setup, chat, captions and mic/camera status.
- Up to 8 people per meeting. Most home and office networks connect directly; a few strict networks need a TURN relay. Add one with the environment variable ICE_SERVERS, for example:
  ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:turn.example.com:3478","username":"user","credential":"pass"}]'

## Recorder, editor and offline use only (no meetings)
Static hosting is enough (Vercel, Netlify, GitHub Pages): upload the files; the meeting rooms just need the Node server.

Once online over HTTPS, Chrome and Edge show an "Install app" button.

# تطبيق ويب – مسجّل الشاشة
للتجربة محليًا: شغّل node server.js ثم افتح http://localhost:8080 في Chrome أو Edge، وافتح العنوان نفسه في تبويب ثانٍ لتجربة اجتماع.
لكي ينضم إليك الآخرون ارفع المجلد إلى استضافة تشغّل Node.js وتوفر HTTPS (مثل Render أو Railway أو Fly.io) واجعل أمر التشغيل node server.js.
الفيديو والصوت ينتقلان مباشرة بين المشاركين، والخادم يمرّر فقط إعداد الاتصال والدردشة والنص المباشر. الحد الأقصى 8 أشخاص في الاجتماع.

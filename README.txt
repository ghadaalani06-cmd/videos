ScreenStudio - screen recorder, video editor and meeting room

RECORDER + EDITOR
  Open index.html, or host the site on a static host such as Vercel/Netlify.
  Screen capture requires HTTPS or localhost.

MEETING ROOM
  The meeting page (room.js) connects to a small Node.js signaling service using
  HTTP endpoints and Server-Sent Events (SSE). Audio/video are sent peer-to-peer
  using WebRTC; the Node service relays signaling messages, chat and captions.

  Local development:
    1. Install Node.js.
    2. Run: npm install
    3. Run: npm start
    4. Keep the server running on port 8080. Configure room.js DEFAULT_SERVER_URL
       to http://localhost:8080 when testing locally.

  Production (Render, Railway, Fly.io, or another Node host):
    1. Create a Node/Web Service connected to this repository's main branch.
    2. Build command: npm install
    3. Start command: npm start
    4. Set room.js DEFAULT_SERVER_URL to the deployed HTTPS service URL.
    5. Deploy/redeploy after changing server.js.
    6. Verify that <service-url>/api/health returns JSON with "ok": true.

  Do not deploy the signaling service as a serverless function. The /api/events
  endpoint keeps long-lived SSE connections open, so the host must support them.
  For restrictive networks, configure a TURN server in /api/config; STUN alone
  may not connect every participant.

LIVE TRANSCRIPT
  In a meeting, each participant should open the Live transcript tab and enable
  "Start live transcript for my microphone". Their browser transcribes their own
  microphone and shares the resulting captions with everyone in the room.
  This is required to capture all speakers. Browser speech recognition support,
  network availability and language accuracy vary. Tell participants and obtain
  their consent before recording or transcribing a meeting.

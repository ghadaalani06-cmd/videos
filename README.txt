ScreenStudio - screen recorder, video editor and meeting room

RECORDER + EDITOR (no server needed)
  Open index.html, or host it on any static host (Vercel/Netlify). Screen capture needs https or localhost.

MEETING ROOM (needs the small server)
  1. Install Node.js, then in this folder run:  npm install   then   npm start
  2. Open http://localhost:8080 -> Meet -> "Use localhost:8080" -> Start a new meeting.
  3. Others open the same address, enter the meeting code and Join.
  - Over the internet: host server.js on a Node host with WebSocket support (Render, Railway, Fly.io; NOT Vercel
    serverless) and enter its wss:// address in the "Meeting server" box. Camera needs https there.
  - Strict firewalls may need a TURN server (only a public STUN server is configured).

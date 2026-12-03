# ScreenStudio public beta security deployment

This branch adds server-side Supabase session checks to the AI API and the Render meeting signaling server, plus browser login guards for workspace pages.

## Required hosting environment variables

Set these in **both Vercel and Render** (use the same Supabase project configured in `auth-config.js`):

- `SUPABASE_URL`: your Supabase project URL.
- `SUPABASE_ANON_KEY`: your Supabase publishable/anon key. This is not the service-role key.

Also set:

### Vercel
- `GROQ_API_KEY` (recommended) or `OPENAI_API_KEY`.
- Optional: `GROQ_TEXT_MODEL`, `GROQ_TRANSCRIPTION_MODEL`.

### Render
- `ALLOWED_ORIGINS`: comma-separated exact browser origins, e.g. `https://videos-delta-eight.vercel.app`. Add your custom domain and any legitimate preview domain only if you intend to support it.
- Keep `PORT` managed by Render.

**Never put a Supabase service-role key, Groq key, or OpenAI key in frontend files or `auth-config.js`.**

## Supabase Auth dashboard

In Supabase → Authentication → URL Configuration:
1. Set Site URL to `https://videos-delta-eight.vercel.app`.
2. Add `https://videos-delta-eight.vercel.app/auth.html` to Redirect URLs.
3. If you use a custom domain, add its auth callback URL too.
4. Configure email confirmation and password reset email templates.

## What this change protects

- The existing `auth.html` / `auth.js` sign-in and sign-up UI remains the account system.
- Workspace pages redirect unauthenticated visitors to sign-in.
- AI requests require a valid Supabase access token and have a basic per-instance burst limit.
- Meeting room connections require an authenticated Supabase user. EventSource uses short-lived one-time tickets rather than putting access tokens in URLs.
- Meeting messages are checked against the authenticated participant, allowed message types and payload size.
- CORS on the Render signaling service is restricted to configured origins.

## Important limitations before a public launch

- The in-memory AI and meeting rate limits are per running process/instance, not global durable quotas. Add a shared rate-limit store (for example Redis/Upstash) and provider spend alerts/limits before scaling.
- A meeting invite code is still a bearer invitation: anyone who receives the code and has an account may join. Do not describe rooms as host-approved or end-to-end private.
- This is not a penetration test. Verify the actual deployed Render service and Vercel environment variables after deployment.
- `server/index.js` is a legacy Socket.IO server and is not the entrypoint configured in `render.yaml` (Render starts root `server.js`). Do not deploy the legacy server separately without applying equivalent authentication.
- Cloud recording from PR #16 is separate and must be merged/deployed and tested independently.

## Manual smoke tests after deployment

1. Open `/recorder.html` in a private/incognito window. It should redirect to sign-in.
2. Create a test account, confirm the email, sign in, and open the recorder.
3. Sign out and confirm protected pages redirect again.
4. Call `/api/ai` without an Authorization header. It should return HTTP 401.
5. Call `/api/ai` with a valid session and a small summarize request. It should succeed (subject to provider configuration).
6. Open a meeting while signed in from two separate test accounts. Both should join using the invite code.
7. Try sending a meeting message without a token. It should return HTTP 401.
8. Confirm a browser origin not in `ALLOWED_ORIGINS` is rejected.
9. Check Render and Vercel logs for configuration errors; do not log access tokens or API keys.

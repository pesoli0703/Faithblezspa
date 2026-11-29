# Healing Hand Spa

The existing site is a static HTML page. The optional support widget uses `assets/spa-chat.js` and `assets/spa-chat.css`; `/api/chat` is a Vercel Node serverless function. It uses Google Gemini for real conversations and a Supabase database for consented follow-up requests and a shared rate limit. The existing WhatsApp link remains available.

## Setup before the assistant can work

1. Create a **new Gemini API key** in Google AI Studio. Revoke any key previously shared in chat or otherwise exposed. Never commit a key or put it in client-side code.
2. Use a Supabase project that you have authorized for this spa. If sharing a project, keep the spa tables separate from other applications and review access and retention policies. Run `db/setup.sql` in its SQL editor. It creates two tables with RLS enabled, no public policies, and a service-role-only rate-limit function. The function is needed even if you only want chat, so requests fail closed if the rate limiter is unavailable.
3. In the Vercel project settings, add these **server-side environment variables** for the relevant environments and redeploy:
   - `GEMINI_API_KEY`: the new Gemini API key.
   - `GEMINI_MODEL`: optional, defaults to `gemini-2.5-flash`; set a supported Gemini generateContent model if needed.
   - `SUPABASE_URL`: the spa project URL, `https://<project-ref>.supabase.co`.
   - `SUPABASE_SERVICE_ROLE_KEY`: its service-role/secret key. This key bypasses RLS; keep it secret and only in Vercel.
   - `RATE_LIMIT_SECRET`: a long, random secret (e.g. output of `openssl rand -hex 32`); used to hash IPs before storing rate-limit counters.
4. Redeploy the branch/production deployment so it receives those variables. A static-only server cannot run the API. The widget offers WhatsApp and explains when the assistant is unavailable if configuration or an upstream service is missing.

## Leads, privacy and operations

Visitors can voluntarily submit their name, enquiry and phone or email with explicit consent. A successful submission is saved to `public.spa_chat_leads` and is visible to authorized staff in the Supabase dashboard; it does **not** automatically send an email or WhatsApp notification. Arrange staff access, monitor the table, and set a deletion/retention schedule and privacy notice appropriate for your business and local law before enabling the form. Avoid collecting sensitive health or payment details. Delete records when no longer needed or on an appropriate request. No chat transcript is saved in the database or browser storage; recent messages stay in the open page's memory and are sent to Google Gemini for each response. Closing the chat clears them. Google and Supabase process data under their respective service agreements; the business should review those terms.

The widget obtains the WhatsApp number from the website's existing floating button and includes the visitor's latest questions in the prefilled link. Visitors choose whether to send it. The AI is instructed to use only site information, acknowledge gaps and hand off to a human, but generative responses can still be inaccurate. Review responses and update the source website when the facts change. The server extracts service information, FAQ entries and schema data from `index.html`; keep the `services` array, FAQ markup and JSON-LD structure intact or adjust `knowledge()` in `api/chat.js` and its tests.

The database rate limiter limits each hashed IP to 20 chat requests and 3 lead requests per hour. This is not a complete anti-abuse system: configure Vercel WAF/rate rules and Gemini usage/billing limits for production, and monitor usage. Shared IPs share a limit. Rate-limit rows are cleaned opportunistically; they contain a keyed IP hash, not a raw IP.

## Local development and tests

Run `node dev-server.js` and open `http://localhost:3000`. To run a real chat, export the environment variables above before starting it. `node --test test/*.test.js` runs the backend tests with mocked providers and does not contact Gemini or Supabase. No dependencies are required. The Node development server is only for local testing, not production.

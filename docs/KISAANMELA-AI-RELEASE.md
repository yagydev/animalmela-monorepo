# Kisaan AI — release, switch-off and rollback (plan EP-23, EP-24)

This turns the plan's runbook (15-Deployment-Runbook) into the steps for this repository. **It is not a release approval.** Each step marked *owner* needs the site owner's explicit go-ahead; nothing here has been run against production.

## Switches (server environment, never `NEXT_PUBLIC`)
Every AI feature is off unless its switch is exactly `true`. Turning one off takes effect on the next request, with no code change. The rest of the site (marketplace, guides, mandi, weather pages, the guide assistant) never depends on these.

| Switch | Turns on | Needs |
|---|---|---|
| `AI_FEATURE_ENABLED` | the streamed AI chat for signed-in users (`/api/ai/chat`, profile, conversations) | `OPENAI_API_KEY` |
| `AI_PHOTO_ENABLED` | crop photo check in the chat (`/api/ai/photo`) | the chat on |
| `AI_VOICE_ENABLED` | server speech to text and spoken answers (`/api/ai/transcribe`, `/api/ai/speak`) | the chat on |
| `AI_VECTOR_SEARCH` | vector search over the published knowledge base | embeddings published, Atlas vector index |
| `AI_TRACE` | redacted request traces in the server log (on unless `false`) | — |
| `AI_OPEN_TO_ALL` | the AI routes for every signed-in user; until then only admins (`authRole: ADMIN`) get answers, others get 403 | the chat on |
| `AI_MCP_ENABLED` | the MCP endpoint `/api/ai/mcp`, admins only (public MCP access needs a separate approval) | — (its tools make no paid calls) |

**Admins only until release.** The /kisaan-ai page, its links in the menu, home page and phone tab bar, and every `/api/ai/*` route are for admins only. To open it to everyone at release: set `AI_OPEN_TO_ALL=true` (the routes) and remove the admin check from `src/app/kisaan-ai/page.tsx` and the hidden links (a code change, PR #117). Make an account admin by setting `authRole` to `ADMIN` on its record in the `users` collection.

With a switch off, its routes answer 404, `/api/assistant` reports it off, and /kisaan-ai falls back to what it did before: guide search, the browser's own dictation and read-aloud, and the earlier guide photo check.

Limits: `AI_DAILY_QUERY_LIMIT` (per user), `AI_GLOBAL_DAILY_QUERY_LIMIT`, `AI_GLOBAL_DAILY_TOKEN_BUDGET` (whole site, per India day), `AI_MAX_OUTPUT_TOKENS`. Photo checks, transcriptions and spoken answers each use one query. Anything refused on the server is free.

## Observing it
- **Admin page** `/admin/ai-usage` (API `GET /api/admin/ai/usage`, admins only): which switches are on, limits and models in force, and site AI queries and tokens for the last 7 India days, with the share of the token budget used. Totals only.
- **Traces** (`lib/ai/trace.ts`): one JSON line per AI request in the Vercel function log, `"kind":"ai-trace"`, with route, outcome (`answered` / `free` / `refused` / `failed`), a short reason (`user-limit`, `format`, `retake-dark`, `provider`, `guide`…), intent, language, tokens, HTTP status and latency in ms.
  - The user appears as a 12-character hash salted with the India day (set `AI_TRACE_SALT` to a private value), so the same person cannot be followed across days.
  - Questions, answers, photos, recordings, profiles, IPs and user ids are never written; tests check this.
- What to watch after a release:
  - `failed` lines (provider or store errors) and their reasons;
  - `refused` with `site-limit` or `token-budget`, which means the site budget is reached;
  - latency (`ms`) on `answered`;
  - the token share on the admin page.

## Release checklist
1. **Code**: the PRs are reviewed and merged in order (#106 → … → #113, then this one). CI (`Kisaan Mela CI/CD`) runs the web-frontend jest suite, which includes the AI tests and the 275-case evaluation, with a fake model. No live call happens in CI.
2. **Preview** *(owner)*: set the switches and a small budget on a Vercel preview only (for example 5 queries per user, 50 per site, 50 000 tokens). `OPENAI_API_KEY` goes in Vercel's encrypted environment, never in the repo or chat.
3. **Indexes**: the app creates its own Mongo indexes on first use for `ai_conversations`, `ai_messages` (TTL) and `ai_usage` (expiry). Vector search additionally needs the Atlas vector index described in KISAANMELA-AI-FOUNDATION.md. This is not destructive, and existing collections are untouched.
4. **Live smoke test** *(owner, budget)*: run the 24 cases the evaluation report marks "needs a live model", with real Hindi, Punjabi and Telugu questions. Include a few real farm photos (to check the darkness and blur limits) and short recordings. Record the results in the evaluation report.
5. **Expert review** *(owner)*: an agronomist and a veterinarian review the published crop and livestock guides. This is a release gate for advisory answers.
   **Telugu review** *(owner)*: a native Telugu speaker reviews `web-frontend/lib/kisaan/telugu.ts` and the Telugu lines in the code (search for `[\u0C00-\u0C7F]`). The Telugu was machine-written. The safety messages for animals and chemicals must keep their exact meaning. Scheme, crop and livestock guide content is still shown in English to Telugu users, labelled as an English summary; the model's answers are in Telugu.
6. **Production** *(owner, separate approval)*: turn on the chat first with low limits, for admins only (leave `AI_OPEN_TO_ALL` unset), then photo and voice one at a time. Open it to everyone last, as described under Switches. Watch the traces and the admin page for a day before raising the limits.

## Switching off and rolling back
In order, least disruptive first:
1. **One feature misbehaves**: set its switch to `false` (`AI_PHOTO_ENABLED`, `AI_VOICE_ENABLED`, `AI_VECTOR_SEARCH`) and redeploy the environment (Vercel → Settings → Environment Variables, then Redeploy). The chat keeps working.
2. **Back to admins only**: set `AI_OPEN_TO_ALL=false` (or delete it). Everyone else gets 403 from the AI routes on the next request.
3. **The AI chat itself**: `AI_FEATURE_ENABLED=false`. The page goes back to guide search, and saved conversations and profiles stay stored.
4. **Cost runaway**: lower `AI_GLOBAL_DAILY_QUERY_LIMIT` or `AI_GLOBAL_DAILY_TOKEN_BUDGET`. New answers stop as soon as the day's total passes it. Reservations are counted before any paid call and given back on failure, so no manual reconciliation is needed. `ai_usage` documents expire on their own.
5. **Bad knowledge content**: `POST /api/admin/ai/knowledge {"action":"rollback"}` (admins) switches the active corpus back to the previous published version in one write. Unpublish or archive the guide in `/admin/editorial` so the next publish leaves it out.
6. **Leaked key**: revoke it in the OpenAI dashboard first, then set the new one in Vercel and redeploy. Keys never appear in logs, traces, the admin page or the browser.
7. **Code rollback** *(owner)*: Vercel → Deployments → promote the previous deployment, or revert the PR. The AI collections can stay; older code ignores them.

Deleting AI data is a separate decision *(owner)*. Users can already delete their own conversations and profile on /kisaan-ai, and conversations expire on their own.

## Not done here, on purpose
- No production deployment, live OpenAI call, Vercel or GitHub setting change: these need separate approval.
- Telugu, LangChain/LangGraph and an MCP server were left out as approved ("no new libraries"); the routing and the tools are plain TypeScript (`lib/ai/chat.ts`, `lib/ai/tools.ts`).

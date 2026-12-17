# KisaanMela AI — streaming chat (first slice)

Existing npm workspaces: backend, backend/marketplace-api, web-frontend, mobile, shared. MongoDB and the existing sign-in are reused. Everything lives in web-frontend; no new libraries.

## What it does
Signed-in visitors on the existing `/kisaan-ai` page get a streamed AI answer. Everyone else, and every request while the feature is off, keeps the current rule-based guide answers (`/api/assistant`).

1. `POST /api/ai/chat` (SSE). It checks, in this order: feature flag (404 when off), rate limit, sign-in (`requireUser`), input (`src/modules/ai/contracts.ts`, languages en/hi/pa).
2. Grounding is free. The question goes through the same matching as `/api/assistant` (`respond`: scheme guides, crop calendars, weather, mandi prices) without calling the AI. If nothing checked matches, the guide reply is returned and nothing is spent.
3. Budget (`lib/ai/budget.ts`, collection `ai_usage`, TTL two days). One query is reserved atomically per user per India day and site-wide. It refuses once the site's daily token budget is used up. A reservation is given back when no AI text reached the user.
4. Tool step (`lib/ai/tools.ts`). One short call, not streamed, in which the model may ask for up to 3 lookups the site's answer does not already give, such as a second crop, another state, or weather together with prices:
   - `scheme_guide`
   - `crop_calendar`
   - `mandi_prices`
   - `weather_forecast`

   Each lookup runs the site's existing `respond` code. Arguments are fixed lists (crops, state codes, scheme slugs), except town and district names, which must be letters only. Unknown tools, invalid arguments and repeats are dropped. Each lookup has a 10 s timeout, and failed or unmatched lookups are left out. Each fact used is sent to the page as a `source` event and listed under "Also checked". If the tool step fails, the answer uses the site's facts alone.
5. The model (`lib/kisaan/openai.ts` `openAIProvider`, the single OpenAI adapter, Responses API, `store:false`) rewrites only the checked facts (the site's answer plus the lookups). Each sentence is checked before it is streamed. Any number must appear in the facts, the lookups or the question. Doses ("ml per litre", etc.) are never passed on. On a failed check or a provider error the stream ends with the checked guide text instead.

## Environment (web-frontend/.env.local or Vercel; never commit, never NEXT_PUBLIC)
```dotenv
AI_FEATURE_ENABLED=false            # chat is off unless exactly "true" and OPENAI_API_KEY is set
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
AI_MAX_OUTPUT_TOKENS=400
AI_DAILY_QUERY_LIMIT=10             # per signed-in user per India day
AI_GLOBAL_DAILY_QUERY_LIMIT=200     # whole site per India day
AI_GLOBAL_DAILY_TOKEN_BUDGET=200000 # whole site per India day (input + output tokens, tool step included)
```
`OPENAI_API_KEY` is also used by the existing guide assistant (question classification, photo signs) when visitors consent.

## Status
- Off by default. No live OpenAI call has been made with this code. All tests use a fake provider and an in-memory or test MongoDB.
- Before switching it on: set the limits above to an agreed budget, then run a small approved live test on a preview deployment.
- Answers stay grounded in checked guides. Agricultural/veterinary expert review of advisory content remains a release gate.

## Not in this slice
Voice (STT/TTS), photo diagnosis through chat, vector search, LangChain/LangGraph orchestration, MCP server for the tools, Telugu, conversation memory, admin usage dashboard.

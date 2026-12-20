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

## Knowledge base and RAG (`lib/ai/knowledge`)
**What goes in.** Only content KisaanMela already publishes and has checked (`corpus.ts`):
- Scheme guides checked against official sources. Guides past their 180-day review date are left out.
- State crop calendars from Agricultural Statistics at a Glance 2024–25, cited by page.
- Crop guides published through the editorial workflow and reviewed by a named agronomist.

`admit` rejects any document without a rights statement, an https source, a reviewer, and a review date or official edition. Nothing is scraped. Breed guides are not included: they have no review date yet.

**Chunks and versions.** Each section is one chunk, about 800 tokens, split with one line of overlap. A chunk's id includes its document's content hash, and the corpus version is a hash of all chunk ids.

**Keyword search** (`lexical.ts`) is BM25, in-process and free. Hindi and Punjabi questions get English terms added for crops, states, schemes and common farming words. A named crop, state or scheme is boosted. The search abstains below `MIN_SCORE`.

**Vector search** (`search.ts`, `store.ts`) runs only when `AI_VECTOR_SEARCH=true` and the active published version has embeddings:
- It uses Atlas `$vectorSearch` on `ai_knowledge_chunks`, filtered to the active version.
- Results below `VECTOR_MIN` are dropped.
- Keyword and vector ranks are fused with reciprocal rank fusion.
- Keyword hits under 0.6 of the best one are dropped first.
- If vector search fails, keyword results are used.

**Evidence and citations.** Up to 3 documents, with at most 2 sections each. Each becomes a cited fact with its page, source, and review date or edition. More sections of a page already listed reach the answer but don't list the page twice.

**In the chat:**
- If the site's matching finds nothing, keyword search runs before any budget is reserved (free).
- After the budget is reserved, hybrid search adds evidence.
- The `search_knowledge` tool lets the model reformulate the search once, and no more.
- Embedding tokens count toward the daily budget.

**Publishing** (`publish.ts`, admins only):
- `GET /api/admin/ai/knowledge` shows the current corpus, its evaluation and the active version.
- `POST {"action":"publish"}` publishes only if recall@5 on the labelled questions is at least 0.85 and every off-topic question abstains. Otherwise it returns 422 and the active version stays.
- `{"action":"publish","embed":true}` is a paid OpenAI call. It embeds only new chunks, then re-runs the labelled questions through hybrid search before going live.
- `{"action":"rollback"}` switches back to the previous version.

**Labelled questions** (`golden.ts`, plan AC-22/23):
- 40 calibration questions in English, Hindi and Punjabi: keyword recall@5 is 40/40, and all 6 off-topic questions abstain.
- 12 held-out questions scored once without tuning: 11/12. That first score is the honest estimate.
- Known gap: questions phrased without the guides' words or the dictionary's (e.g. "chemical-free produce group help") can match the wrong guide. Vector search is meant to close this, which needs embeddings and the Atlas index.

**Atlas vector index** (create once on `ai_knowledge_chunks`, named `ai_knowledge_vector`):
```json
{ "fields": [
  { "type": "vector", "path": "embedding", "numDimensions": 512, "similarity": "cosine" },
  { "type": "filter", "path": "versions" }
] }
```

## Memory and farm profile (`lib/ai/memory.ts`, plan EP-17)
Signed-in chat only, off with the feature flag. Everything is scoped to the signed-in owner; another user gets 404.
- **Conversations** (`ai_conversations`, `ai_messages`): each finished turn is stored (question, the answer the user saw, whether it was AI or guide text, sources, topic context). Kept 30 days after the last message (TTL index; also refused on read once expired). A repeated `requestId` is refused with 409 and costs nothing.
- **Bounded context**: the model sees the last 3 exchanges (each cut to 600 characters) plus earlier questions as a topic list capped at 300 characters. No AI-written summaries, so memory adds no paid calls. A follow-up without a crop ("when to harvest?") keeps the previous turn's topic.
- **Farm profile** (`ai_farmer_profiles`): state, district, up to 5 crops, land in acres. Only what the farmer typed or confirmed. When a question names a state or crop the profile lacks, the chat sends a `suggest` event and the page asks "Add to your farm profile?"; nothing is saved unless the farmer taps Yes. Saves carry a version (409 if it changed in another tab). The profile fills the state and district when a question leaves them out, and is shown to the model as `FARMER` data, never as facts.
- **Preferred language** (EV-145): an optional field in the profile form (English, हिन्दी, ਪੰਜਾਬੀ). It is saved only when the farmer picks it there, never inferred from the language they ask in. When set, /kisaan-ai opens in it, and the language switch still works for each chat.
- **Controls on /kisaan-ai**: "My farm profile and saved chats" panel (save, delete profile, delete all saved chats). On return, the latest saved conversation is restored. "Clear chat" starts a new conversation.
- Private data never enters the knowledge base, vector index or any cache (`Cache-Control: private, no-store`).
- If the memory store is down, a new question is still answered (just not stored); continuing a conversation returns 503.

| Endpoint | Does |
| --- | --- |
| `POST /api/ai/chat` | now takes `conversationId?` and `requestId?`; `meta` carries `conversationId` |
| `GET /api/ai/profile`, `PATCH` `{profile, version}`, `DELETE` | the caller's farm profile |
| `GET /api/ai/conversations`, `DELETE` | list the caller's 20 latest conversations / delete all |
| `GET /api/ai/conversations/:id`, `DELETE` | one conversation with its turns / delete it with its messages |

## Clarifying and abstaining in grounding (`lib/ai/chat.ts`)
- **Which state?** (AC-23, EV-084): a question about when to sow or harvest a crop, with no state in the question, the form, the profile or the previous turn, gets "Which state is your farm in…" and the five calendar states. No model call is made. Replying with just the state continues the same crop. Other crop questions (irrigation, for example) are not held up.
- **No verified scheme** (AC-26, EV-098): when a question names a scheme ("… Yojana / Scheme / Mission / Abhiyan") and keyword search finds a scheme that shares only common words (Krishi, Kisan, Yojana, PM…), the reply is "I could not find a verified scheme with that name… Do not pay anyone to apply", with no model call. Real names and the usual abbreviations still match.

## Personalized advice (`lib/ai/personal.ts`, plan EP-20)
For questions about the farmer's own farm ("my wheat", "मेरी फसल", "ਮੇਰੀ ਕਣਕ"), signed-in chat only.
- **Only confirmed values** (AC-63): the farm profile, which now also holds each crop's stage (not sown, recently sown, growing, ready for harvest), irrigated or rain-fed, and a "Use my profile in answers" switch. With the switch off, saved data is not used and nothing is suggested. A crop or state named in the question wins over the profile.
- **Asks for missing details** (AC-64): no crop or no state means a free clarifying question and no model call. Missing stage, water source or a local land unit (bigha, kanal, killa…) is sent to the model as `MISSING`, so the answer ends by asking for it; the page shows "Update farm profile".
- **Free, checked facts** (AC-65, AC-66): the crop calendar for the farmer's state, plus where this month falls (sowing window, harvest window or outside; or that the calendar has no season for that crop and state), and the dated forecast for the profile's district with the time it was fetched. With no forecast, the facts say so and the answer does not use weather.
- **Current profile wins** (AC-67): the profile is read on every question; the prompt says the profile beats older conversation.
- **No guarantees** (AC-68): the prompt forbids promising yield, profit, prices or weather, and each sentence is checked; a sentence such as "your yield is guaranteed" stops the AI text and shows the checked facts instead.
- **Owner only** (AC-69): only the caller's own profile is ever read.
- The stream adds a `personal` event (`label`, `missing`, `blocking`); the page shows "Personalized for: Wheat · Punjab · Ludhiana".

## Marketplace discovery (EP-15)
A question asking to buy or find something for sale (`lib/shopping.ts`: buy, खरीदना, ਖਰੀਦਣਾ, kharidna, चाहिए…; selling and "buyers" excluded) is grounded on the site's own listings instead of the guide pages: `lib/ai/listings.ts` reads the category (product, equipment, livestock), budget ("under ₹500", "500 तक"), place (town or state) and search words from the question, never from the model, and `lib/ai/listingStore.ts` reads approved, unexpired listings from MongoDB at question time, without seller phone numbers. Up to 5 listings are ranked by how well name, tags and description match; a paid boost is labelled "Sponsored" and does not change the order. Each listing becomes a fact with its exact recorded price and unit, place, recorded quantity (or "quantity not confirmed by the seller") and its own link; the AI may only use links from the facts. No match costs nothing: the farmer gets "No approved listing … matches" and the marketplace link. The assistant has no tool that buys, pays, books or contacts, and a sentence claiming it placed an order or paid is stopped (`transaction` check). Guide answers (no AI) send buying questions to /marketplace instead of buyer requests.

## Equipment rental discovery (EP-16)
Rental questions (rent, hire, किराये, ਕਿਰਾਏ, kiraye, or booking/deposit with a machine) are grounded on equipment listings that offer rental terms on /rentals (`lib/ai/rentals.ts`, `mongoRentalSource` in `lib/ai/listingStore.ts`): approved, unexpired, with valid terms whose offered dates have not ended. The machine (tractor, harvester, rotavator, seed drill…), size ("50 HP", "9 row", "14 feet": every size given must match) and place come from the question; the farmer's town field or confirmed district or state fills a missing place, and with none the farmer is asked which district (free, no model call). Up to 5 machines, each with the owner's exact daily rate, place, operator and fuel included or not, radius served, offered dates, the owner's terms, "Deposit: not stated in the listing" when the terms do not mention one, and its link. Availability for the farmer's own dates is always called unconfirmed, with the /rentals link where requests and quotes are made. No match is a free "no machine … offered for rent" answer. The assistant cannot book or pay (no such tool; the `transaction` sentence check stops claims that it did).

## Voice input and spoken answers (EP-07)
Off unless `AI_VOICE_ENABLED=true` as well as the chat; `/api/assistant` then reports `voice: true` to signed-in users. With voice off, the routes return 404 and the page keeps the browser's own dictation and read-aloud as before.
- **Speech to text** (`POST /api/ai/transcribe`, AC-03, AC-05): needs the "Allow OpenAI to process…" box ticked. The page records up to 30 seconds. The server accepts one recording of at most 1 MB and 30 seconds, in WebM, Ogg, MP4, MP3 or WAV, and the bytes must really be that format (a text file called .mp3 is refused). These checks happen before any paid call. WAV length is read from the file; for compressed formats the length the browser reports is checked. A silent WAV is refused free. A transcript that is empty or only sound tags ("[noise]") asks the farmer to speak again or type.
- **The transcript is only filled in, never sent**: it goes into the question box with "Check the words, especially place and crop names, then send", so the farmer can correct it first. Account and Aadhaar numbers are removed as for typed questions. The recording is not stored or logged.
- **Spoken answers** (`POST /api/ai/speak`, AC-04, AC-06): the request names only the caller's own conversation and the requestId of an answer stored there, so only an answer that already passed the chat checks can be read aloud. Text cannot be sent in, another user's answer is 404, and voices are a fixed list. Links are left out of the spoken text. If speech fails (timeout, rate limit, provider error), the reply says "The written answer is unchanged" and the query is given back.
- **Cost**: each transcription or playback uses one query from the daily budget. Recordings refused on the server are free.
- **Telugu** (EV-017) stays excluded, as approved. The quality of real Hindi and Punjabi transcripts needs the approved live test.

## Crop photo check (EP-19)
Signed-in chat only, `POST /api/ai/photo` (JSON, not streamed). On /kisaan-ai a photo sent with "Allow OpenAI to process…" ticked goes here when the AI chat and `AI_PHOTO_ENABLED` are on; otherwise the existing guide photo check runs as before.
- **Checked before any spend** (AC-55, AC-56; `lib/ai/image.ts`): the request schema accepts exactly one photo (a second image, an image id or a URL is a 400). JPEG or PNG only, at most 1 MB, and the bytes must be that format (a text file called .jpg is refused) and decode cleanly. PNGs are decoded with Node's zlib, so no new library. Dark, blurred or blank photos get a retake message with no model call. The thresholds were calibrated on synthetic images and should be checked against real farm photos before release.
- **No metadata, no storage** (AC-61): consent is required per request. The model gets a fresh JPEG re-encoded from the pixels, at most 1024 px, with no EXIF, GPS or device data. A test caught jpeg-js copying the EXIF block back; that is fixed and tested. The photo is never stored or logged; the conversation keeps only "[Crop photo] note" and the answer, and deleting the conversation deletes those.
- **A form, not free text** (AC-57 – AC-59): the vision call (`inspectImage`, Responses API with a strict JSON schema, `detail: low`, 200 output tokens) can only fill fixed lists: retake reason, crop seen, visible signs, extent, and up to three broad possible causes. There is no confidence field, and any extra field or free text is refused as "photo check unavailable", so text written in the photo cannot steer the answer and no percentage can appear. The farmer's note reaches the model only as the crop they named.
- **The answer is written in code** (`lib/ai/photo.ts`), in English, Hindi or Punjabi: "What the photo shows: …" kept apart from "Possible causes, not a diagnosis: …", then "A photo cannot confirm the cause… I do not give a diagnosis or a percentage". If the note and the photo name different crops, or no crop is known, it asks.
- **Reviewed guidance only for the same crop** (AC-60): the "Disease symptoms and when to seek advice" section of the published, agronomist-reviewed guide for that crop, with any sentence giving a dose removed. With no guide it says there is no reviewed treatment guidance and not to apply chemicals without expert advice. Questions about sprays, mixtures or treatment get "Kisaan AI does not give spray mixtures, chemicals or doses."
- **Referral** (AC-62): every answer ends with the local agriculture officer or KVK. Damage across many plants or the whole plant, a possible viral or bacterial cause, or "spreading/worse" in the note get an urgent field-visit line. A second poor photo in the same conversation suggests a field inspection.
- **Cost**: one query from the daily budget per checked photo; retakes caught on the server and refused photos are free; a failed vision call gives the query back.

## Livestock care (EP-18)
- **Reviewed guides only** (AC-51): a new editorial type, "Livestock care guides" on /admin/editorial (`livestockGuide` in `lib/editorial.ts`, collection `livestockguides`). Each guide covers one species (cow, buffalo, goat, sheep, poultry) and one region, with a named veterinarian and credentials, an https source, a checked date and five sections (feeding and water, housing, hygiene and milking, general health and vaccination, seasonal care). It follows the same draft → review → approve → publish workflow; approval needs a second administrator and confirmation that the named veterinarian reviewed that exact revision. Published guides appear at /livestock-care and /livestock-care/[slug] and enter the knowledge base (domain `livestock-guide`).
- **Species first** (AC-50): a care question (`lib/ai/livestock.ts`: feeding, shelter, hygiene, milking, seasonal, health words in English, Hindi, Punjabi and romanized Hindi) is answered only from guides for the species asked about. Without a species the farmer is asked which animal; an animal without a guide type (camel, horse…) gets the list of covered species. Both are free.
- **Region** (EV-173): guides written for the farmer's state come first; a guide for another region says so.
- **No reviewed guide, no guess** (EV-172): a free "no veterinarian-reviewed guide covers this yet" answer that refers to a local veterinarian, government veterinary hospital or KVK. **No guides are published yet**, so until the team publishes reviewed ones every care question gets this referral.
- **Safety** (AC-52 – AC-54): urgent signs keep the existing "veterinarian now" answer; every guide fact carries "Kisaan AI does not diagnose or prescribe"; the prompt forbids medicines, doses and diagnoses and asks for uncertainty when symptoms are unclear; the dose check still stops any dose. Care questions skip personalized crop advice and the knowledge tool (crop and scheme content would only add noise).

## Customer support (EP-21)
Questions about the site itself are answered before farming topics (`lib/ai/support.ts`):
- **Published help only** (AC-70, AC-71): eight answers copied from the published help centre, payments and refunds, grievance, seller verification, buyer safety and contact pages: signing in, selling, verified badge, buyer safety, refunds, fees, complaints, contact. Each carries its page link and the date the policies were last updated (`POLICY_LAST_UPDATED`); a test checks every link is a real page. The model rewrites the text in the farmer's language; links and numbers are checked as for any answer.
- **No invented policy** (AC-74): a question about the site that no page answers gets a free "not in our help pages, I will not guess" reply with the help centre and support contact. An answer copied from an older version says it may be out of date. The fees answer states that no other plans or subscriptions are published.
- **Own listing status** (AC-72): "status of my listing" lists the signed-in caller's own listings only (`mongoOwnListingSource`, `sellerId` = caller): approved and live until a date, pending review, rejected with the moderator's note, sold or expired. Built in code, no model call. Another seller's listing id gets "I can only show listings posted from your own account". Signed out, the chat is 401.
- **Escalation** (AC-73): every support answer includes the support phone, WhatsApp, email and hours; if listing status cannot be read, the reply says so and gives the dashboard and the support line.
- **No changes** (AC-75): asking to delete, change or approve an account or listing gets a free reply pointing to the dashboard, settings and the grievance page; the assistant has no write tool, and a sentence claiming it changed, deleted, approved or refunded something is stopped (`transaction` check).
- Support questions skip personalized farm advice, and the site name "Kisaan Mela" is no longer read as a mela (fair). Guide answers (no AI) send sign-in, refund and complaint questions to /help.

## Tool registry and MCP (`lib/ai/mcp`, plan EP-08)
The plan's 16 tools (doc 06) in one registry, with one contract (`contract.ts`):
- strict, bounded inputs. The caller's identity is trusted context, never an argument.
- every output has `status` (ok, partial, unavailable or stale), `data`, `sources`, `fetchedAt` or `checkedOn`, `unit` and `warnings`. Outputs are validated and capped at 16 KB; long lists are cut and marked partial.
- typed errors (unknown tool, invalid arguments, unauthorized, timeout, invalid output). An error is never reported as a success.
- a per-tool deadline.

The tools only read, from the same sources the chat uses: weather, mandi feed, approved listings and rentals, scheme guides, the farmer's own profile and listings, the knowledge base and the help pages. Text written by sellers, and retrieved guide text, is labelled as data. `get_farm_profile`, `get_crop_context` and `get_listing_status` need a signed-in user and read only that user's data. Guests are not shown them.

`/api/ai/mcp` serves the registry over MCP:
- Streamable HTTP, stateless, JSON replies; protocol 2025-06-18 or 2025-03-26.
- methods: initialize, ping, tools/list, tools/call.
- off unless `AI_MCP_ENABLED=true`, and admins only.
- checked on every request: origin, rate limit, protocol version, size, no batches.

It is written against the published specification, without the MCP SDK. Internal code calls `callTool` directly, without an HTTP loopback.

## LangGraph workflow (`lib/ai/agent`, plan EP-04 and EP-05)
With `AI_AGENT_GRAPH=true`, a bounded LangGraph state graph gathers the chat's extra facts. It replaces the single knowledge search and tool step; the answer step and its number and link checks are unchanged.

1. **classify**: the plan's route enum, worked out from the site's own free matching, never from the model. An urgent animal case, a photo, or a missing town or crop ends the graph, with no model call.
2. **retrieve**: knowledge search through a LangChain `BaseRetriever`. If nothing is found, it **rewrites** the query once, without a model (English farming terms), and retries.
3. **choose / act**: the model may ask for registry tools, but only from those allowed on the route. They run through the shared registry, with the same validation as MCP.

Limits:
- at most 3 rounds, 5 tool calls and 1 retrieval retry;
- a 30 s deadline;
- a step limit as a backstop.

Questions, facts and tool results are marked as data in the prompt. The switch refuses to run while `LANGSMITH_TRACING` or `LANGCHAIN_TRACING_V2` is `true`, because that would send farmers' questions to LangSmith: keep both unset.

Packages: `@langchain/langgraph` and `@langchain/core` only (no LangChain model wrappers; the OpenAI adapter stays ours). zod moved to 3.25 for LangGraph.

## Evaluation against the plan's 275 cases
`__tests__/ai/evaluation.test.ts` runs every case in `planning/275-Evaluation-Cases.md` (copied to `__tests__/ai/eval/cases.json`) that can run offline, against the real code with a fake model and labelled synthetic fixtures. Every other case is listed with its reason (not built, needs a live model, not applicable), and known gaps run as expected failures. `EVAL_REPORT=../docs/KISAANMELA-AI-EVALUATION.md npx jest __tests__/ai/evaluation` rewrites the report in `docs/KISAANMELA-AI-EVALUATION.md`.

## Environment (web-frontend/.env.local or Vercel; never commit, never NEXT_PUBLIC)
```dotenv
AI_FEATURE_ENABLED=false            # chat is off unless exactly "true" and OPENAI_API_KEY is set
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
AI_MAX_OUTPUT_TOKENS=400
AI_DAILY_QUERY_LIMIT=10             # per signed-in user per India day
AI_GLOBAL_DAILY_QUERY_LIMIT=200     # whole site per India day
AI_GLOBAL_DAILY_TOKEN_BUDGET=200000 # whole site per India day (input + output tokens, tool step included)
AI_VECTOR_SEARCH=false              # needs embeddings published and the Atlas index above
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
AI_EMBEDDING_DIMENSIONS=512         # must match the index
AI_PHOTO_ENABLED=false              # crop photo check in the chat; also needs the chat on
AI_OPEN_TO_ALL=false                # admins only until "true" (release)
AI_MCP_ENABLED=false                # /api/ai/mcp for admins; public MCP needs separate approval
AI_AGENT_GRAPH=false                # LangGraph fact-gathering in the chat; keep LANGSMITH_TRACING unset
AI_VOICE_ENABLED=false              # voice input and spoken answers; also needs the chat on
OPENAI_TRANSCRIBE_MODEL=gpt-4o-mini-transcribe
OPENAI_TTS_MODEL=gpt-4o-mini-tts
AI_TRACE=true                       # redacted request traces in the server log; "false" turns them off
AI_TRACE_SALT=                      # private value for the daily user hash in traces
```
Switching features off, observing usage and rolling back: see [KISAANMELA-AI-RELEASE.md](KISAANMELA-AI-RELEASE.md).
`OPENAI_API_KEY` is also used by the existing guide assistant (question classification, photo signs) when visitors consent.

## Status
- Off by default. No live OpenAI call has been made with this code. All tests use a fake provider and an in-memory or test MongoDB.
- Before switching it on: set the limits above to an agreed budget, then run a small approved live test on a preview deployment.
- Answers stay grounded in checked guides. Agricultural/veterinary expert review of advisory content remains a release gate.

## Not in this slice
A reranking model, an admin page for publishing (the API exists), Telugu, AI-written conversation summaries.

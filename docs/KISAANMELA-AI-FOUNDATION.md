# KisaanMela AI — EPIC 01 foundation

Existing npm workspaces: backend, backend/marketplace-api, web-frontend, mobile, shared. Retain MongoDB and existing authentication. The initial AI module lives in web-frontend; server-only provider code is under lib/ai. Shared request contracts contain no secrets.

## Local environment (web-frontend/.env.local, never commit)
```dotenv
AI_FEATURE_ENABLED=false
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
SARVAM_API_KEY=
AI_MAX_OUTPUT_TOKENS=500
AI_DAILY_QUERY_LIMIT=10
AI_MAX_AUDIO_SECONDS=30
```
Omit unused blank key variables until configured. Feature disabled by default. Set secrets in Vercel preview settings, not NEXT_PUBLIC variables.

## Status
Initial contracts, configuration and OpenAI adapter only. No public inference endpoint is exposed. Authentication integration, enforced quotas, correlation IDs, health route, Sarvam implementation, orchestration, and tests are pending. Configuration limits alone do not enforce quotas. Verify provider model availability and API contract before enabling. Do not enable production until authenticated endpoints, budget enforcement and tests are complete.

## Next
Inspect actual web API/auth implementation, reuse verified identity, implement authenticated chat endpoint and usage reservation, add mock-provider tests, then voice integration. Run npm run type-check and npm test in web-frontend.

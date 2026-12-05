# Security audit — December 2026

Scope: whole monorepo, with depth on the deployed app (`web-frontend`, Next.js on Vercel).
Branch: `security/hardening`.

## ⚠️ Actions only the owner can take

1. **Rotate the MongoDB Atlas password now.** `web-frontend/env-config.txt` committed a real
   connection string (user + password, cluster `cluster0.fwjkpvc`). The file is deleted on this
   branch, but it remains in git history and on GitHub. Change the Atlas user's password, update
   `MONGODB_URI` on Vercel, and restrict Atlas Network Access (avoid `0.0.0.0/0` if possible).
2. **Purge it from history** (optional once rotated): `git filter-repo --path web-frontend/env-config.txt --invert-paths`, then force-push. Coordinate with anyone who has a clone.
3. **Restrict the Google Maps / Firebase browser keys** that were in `web-frontend/env.example`
   (HTTP-referrer restriction in Google Cloud Console), or rotate them.
4. **Set in Vercel** (production): `JWT_SECRET` (≥32 random chars), `OTP_PEPPER`, and
   `CMS_WEBHOOK_SECRET` if the CMS webhook is used. Razorpay keys are now *required* for
   payments in production (no more mock success).

## Findings and fixes

| # | Severity | Area | Issue | Fix |
|---|---|---|---|---|
| 1 | Critical | Secrets | Real MongoDB credentials committed (`env-config.txt`) | File removed; see actions above |
| 2 | Critical | Dependencies | `next@14.0.4`: middleware auth bypass (CVE-2025-29927), unauthenticated RCE in image optimizer, SSRF, cache poisoning… (all 14.x affected) | Upgraded to **Next 15.5.29 + React 19** |
| 3 | Critical | Payments | `/api/marketplace/payment/verify` didn't bind the Razorpay order to the app order (a cheap payment could confirm any order); no auth; mock "success" in production when keys missing | Order ownership + matching `razorpayOrderId` + constant-time HMAC; idempotent paid flip; mock only outside production |
| 4 | Critical | Payments (marketplace-api) | Any buyer could `POST /payments/razorpay/mock-complete/:id` to mark **any** order paid | Mock disabled in prod/when Razorpay configured, ownership check; new signed `razorpay/verify/:orderId` endpoint |
| 5 | Critical | AuthZ | ~40 write endpoints had no auth: CMS events/vendors/products, listings create/update/delete, farmers CRUD, schemes, stalls, reviews… | Shared guard `lib/auth/guard.ts` (`requireUser` / `requireAdmin` / `ownsOrAdmin`) — every check reloads the user and enforces `tokenVersion` |
| 6 | High | IDOR / PII | `GET /api/marketplace/livestock/dashboard?phone=…` returned anyone's leads (buyer names, phones, messages); `GET /api/marketplace/orders` listed all orders with PII | Identity from the session only |
| 7 | High | Ownership | Lead status: phone check was optional (omit `sellerPhone` → no check). Boost: "proof" was the publicly shown seller phone | Session user must own the listing/lead |
| 8 | High | Mass assignment | Listing/product updates spread the request body (`sellerId`, `status`, `featured`, `farmerId`… writable) | Field allow-lists (`lib/marketplace/listingInput.ts`, `pick`) |
| 9 | High | Orders | Client-chosen `buyerId`; negative quantities produced negative totals | Buyer from session, integer quantity 1–10 000, server-side pricing |
| 10 | High | Secrets | Hard-coded JWT fallbacks (`'fallback-secret'`, `'your-super-secret-jwt-key'`, …) in `backend/` and `web-frontend/lib/config.js` → forgeable tokens if env unset | Fallbacks removed; startup fails without secrets |
| 11 | High | XSS | `/api/placeholder/<script>…/1` reflected path into an SVG served from the site origin | Integer-only dimensions + sandbox CSP on the response |
| 12 | High | Auth | Fake `/api/change-password` (demo passwords, base64 "token") and `/api/reset-password` (accepted any forged token, reported success) | Real change-password (bcrypt verify, revokes all sessions); reset routes return 410 (no reset links are issued — use OTP) |
| 13 | Medium | Brute force | No limit on password login | DB-backed per-account and per-IP limits |
| 14 | Medium | Injection / DoS | Unescaped user input in `$regex`/`RegExp` (ReDoS), JSON `filters` allowed `{"$ne":…}` operators, unbounded `pageSize`, ReDoS-prone email regex | `escapeRegex`, `scalar`, `clampInt`, `safeSort` in `lib/security/input.ts`; linear email regex |
| 15 | Medium | Upload | Unauthenticated; trusted client MIME type | Auth + rate limit + magic-byte check |
| 16 | Medium | Webhook | `/api/cms/webhook` unauthenticated and logged the whole body | HMAC-signed (`CMS_WEBHOOK_SECRET`), body not logged |
| 17 | Medium | Cost abuse | AI endpoints callable anonymously, unbounded prompt context | Auth on generator, hourly limits, capped inputs |
| 18 | Medium | Infra | prod compose: default DB/Redis passwords; Mongo, Redis, API published on all interfaces | Passwords required; internal ports bound to 127.0.0.1 |
| 19 | Medium | CORS (marketplace-api) | `origin: true` + credentials when `CORS_ORIGIN` unset | Explicit allow-list; none in production unless configured |
| 20 | Medium | PII | Public product/farmer endpoints returned farmer email + mobile | Removed from public responses |
| 21 | Low | Headers | No CSP/HSTS/Permissions-Policy, `X-Powered-By` exposed | Baseline CSP, HSTS (prod), Permissions-Policy, `poweredByHeader: false` |
| 22 | Low | CI | Workflows had default (write) token scope | `permissions: contents: read`; new `security.yml` (gitleaks + npm audit) |
| 23 | Low | Deps | `mongoose` (sanitizeFilter bypass, prototype pollution), `axios` (SSRF), `nodemailer` (SMTP injection); unused `next-i18next` (critical path traversal via `i18next-fs-backend`), bogus `crypto` npm package | Upgraded / removed |

## Not changed (recommendations)

- **Mobile app** stores tokens in plain `AsyncStorage`; move to Keychain/Keystore (`react-native-keychain` or `expo-secure-store`). Needs a native rebuild.
- **In-memory rate limiter** (`lib/rateLimit.ts`) is per serverless instance; for strict limits use a shared store (Upstash/Redis). Login and OTP limits already use MongoDB.
- **Boost** is still free (payment "coming soon"); now only the owner can boost.
- **Mock endpoints** (`/api/farmers-market/{cart,listings,orders,profile,register,send-otp,messages}`) return fake data and persist nothing; replace or remove when the real flows ship.
- **Legacy `backend/`** (Next pages API + Express) and `backend-spring/` are not deployed by `vercel.json`; secrets fixed, otherwise not hardened further. Consider deleting what is unused.
- **TypeScript**: `ignoreBuildErrors: true` hides ~140 pre-existing type errors (mostly untyped Mongoose docs). Worth paying down.
- Remaining `npm audit` items are mainly transitive dev/build tooling (babel, glob, workbox via `next-pwa`, which is unmaintained — consider `@serwist/next`).

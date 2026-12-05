# KisaanMela: login, mobile/email OTP registration and logout

Branch `feature/otp-auth-email-mobile`. Applies to `web-frontend` (the Next.js app deployed to kisaanmela.com on Vercel).

**Scale tier: Small.** Estimate: under 1 req/s average and a few req/s at mela peaks, one team, one workflow. A single Next.js app, MongoDB and an SMS/email provider are enough. No queue, no extra service and no AI are needed (see §4).

---

## 1. Problem framing

**Users:** farmers, buyers, sellers/vendors and service providers, mostly on Android phones over mobile data. Many have a phone number but no email address, and some have no password habit.

**Outcome:** a signed-in session (httpOnly cookies) that is tied to a verified mobile number or email.

### Functional requirements

| # | Requirement |
|---|---|
| F1 | Register with **mobile OTP** (name, role, +91 number, then a 6-digit SMS code) |
| F2 | Register with **email OTP** (name, role, email, then a 6-digit email code) |
| F3 | Log in with mobile or email OTP. If the number/email is new, collect the name inline and create the account |
| F4 | Keep email/username + password login for existing password accounts |
| F5 | Log out of this device. Log out of **all** devices |
| F6 | Keep the React Native app's legacy endpoints (`/api/auth/otp/send`, `/otp/verify` with `{mobile, otp}`) working |

### Non-functional requirements and KPIs

All targets below are estimates.

| Area | Target |
|---|---|
| OTP send latency (server) | p95 < 1.5 s (dominated by the provider) |
| Verify / me / refresh latency | p95 < 300 ms |
| OTP delivery success | ≥ 97% delivered within 30 s |
| Code entry success | ≥ 90% of requested codes are verified |
| Security | no OTP brute force (≤ 5 guesses per code), no account enumeration from the request step, single-use codes and refresh tokens |
| Data residency | MongoDB Atlas in an India region (ap-south-1) is recommended |

### Assumptions

| Assumption | If wrong |
|---|---|
| Production is `web-frontend` on Vercel with MongoDB (from `vercel.json`) | If Spring Boot is the real backend, port `lib/auth/otpChallenge.ts` to `backend-spring/modules/auth` |
| SMS goes to Indian numbers only (+91) | Add an E.164 parser and per-country providers |
| A DLT-registered sender/template is available (Fast2SMS OTP route or MSG91 OTP template) | Without DLT, Indian carriers will block the SMS |
| An SMTP sender is available (Amazon SES Mumbai or similar) | Email OTP stays in console mock mode outside production |

**Out of scope:** Google/Facebook sign-in, WhatsApp OTP, password reset redesign, KYC.

---

## 2. Architecture

### Functional flow (what people experience)

```mermaid
flowchart TB
  subgraph U[User]
    A([Open /login or /register]) --> B{Mobile or Email?}
    B --> C[Enter number / email<br/>+ name & role on /register]
    E[Enter 6-digit code]
    H[Enter name & role]
    Z([Signed in → dashboard])
    L([Tap Sign out / Sign out of all devices])
  end
  subgraph P[KisaanMela platform]
    C --> D[Check limits → send code<br/>same reply for new & existing]
    E --> F{Code correct,<br/>unexpired, < 5 tries?}
    F -- no --> G[Show 'N attempts left' or<br/>'request new code'] --> E
    F -- yes --> K{Account exists?}
    K -- yes --> Z
    K -- no, name given --> M[Create verified account] --> Z
    K -- no name --> H --> M
    L --> N[Revoke session(s), clear cookies] --> O([Back to /login])
  end
```

There is no human reviewer or approver role. The only human in the loop is the user proving they own the number or email.

### Deployment

```mermaid
flowchart LR
  Phone[Browser / RN app] -->|HTTPS| Edge[Vercel Edge<br/>middleware.ts]
  Edge --> Fn[Vercel Node functions<br/>/api/auth/*]
  Fn -->|TLS| Atlas[(MongoDB Atlas<br/>ap-south-1<br/>users · otpchallenges ·<br/>ratewindows · refreshtokens)]
  Fn -->|HTTPS| SMS[Fast2SMS / MSG91 / Twilio]
  Fn -->|SMTP 587 STARTTLS| Mail[Amazon SES ap-south-1<br/>or other SMTP]
  GH[GitHub Actions: jest] --> Vercel[Vercel deploy]
  Fn -.logs.-> Logs[Vercel logs]
```

### Components

| Component | Responsibility | Where | Sync/async |
|---|---|---|---|
| Login / Register pages | Collect contact, code and profile; send same-site redirects only | `src/app/login`, `src/app/register`, `src/components/auth/AuthParts.tsx` | sync |
| AuthProvider | Session state, refresh every 12 min, logout / logout-all | `src/components/providers/AuthProvider.tsx` | sync |
| Middleware | Redirect protected pages when no session cookie is present | `src/middleware.ts` | sync (edge) |
| OTP routes | HTTP layer, cookies, legacy compatibility | `src/app/api/auth/**` | sync |
| Auth service | Accounts, tokens, signup, logout | `lib/auth/service.ts` | sync |
| OTP challenge service | Generate, HMAC, attempts, single use, signup token | `lib/auth/otpChallenge.ts`, `lib/auth/otp.ts` | sync |
| Rate limiter | Atomic per-hour counters per identifier and per IP | `lib/auth/rateLimitOtp.ts`, `models/RateWindow.js` | sync |
| Senders | SMS (Fast2SMS → MSG91 → Twilio) and SMTP email; mock in dev, fail closed in prod | `lib/auth/sms.ts`, `lib/auth/email.ts` | sync, 8 s timeout |

### Critical path: new user via the login page

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as /api/auth
  participant DB as MongoDB
  participant S as SMS provider
  B->>A: POST otp/request {channel:sms, identifier}
  A->>DB: RateWindow $inc (id, ip) · upsert OtpChallenge (HMAC)
  A->>S: send code
  A-->>B: {challengeId, sentTo:"+91 98•••••210", resendInSec:30}
  B->>A: POST otp/verify {challengeId, code}
  A->>DB: findOneAndUpdate attempts<5 → $inc attempts
  A->>A: timingSafeEqual(HMAC)
  A->>DB: status pending→verified (atomic)
  A->>DB: find user by mobile → none
  A-->>B: {status:needs_profile, signupToken (15 min)}
  B->>A: POST register {signupToken, name, role}
  A->>DB: clash check → status verified→consumed → create user
  A->>DB: RefreshToken {jti}
  A-->>B: Set-Cookie km_access(15m), km_refresh(7/30d) · {user}
```

### Decisions (ADRs)

| Decision | Alternatives | Why rejected | Revisit when |
|---|---|---|---|
| Auth lives in the Next.js app on Vercel | Spring Boot service; Express backend | `/login` called Spring at `localhost:8080` by default, which is not deployed with the site. One runtime is simpler | A separate API serves several clients at scale |
| Own OTP challenge store in Mongo | Twilio Verify, MSG91 verify API | Both work, but they tie verification to one vendor and email OTP would need a second system. The store is about 200 lines and is tested | You want vendor-managed fraud protection (Twilio Verify Fraud Guard) |
| One flow for login and sign-up ("continue with phone/email") | Separate login and register that reveal "not registered" | Avoids account enumeration; common Indian UX | — |
| No user document until the OTP is verified | Old `otp_init` (create an unverified user first) | Squatting on numbers; junk records | — |
| httpOnly cookies plus rotating refresh tokens (existing) | localStorage JWT | XSS can read localStorage | — |
| `tokenVersion` on the user for logout-all | Access-token denylist | `/me` already loads the user; no extra store needed | — |
| Mongo counters for rate limits | Upstash Redis | Not needed at this scale | > 50 OTP req/s |

---

## 3. Design patterns

| Pattern | Where | Failure it prevents |
|---|---|---|
| Atomic conditional update (compare-and-set) | `attempts < 5` increment; `pending→verified→consumed`; refresh-token revoke | Parallel guessing past the limit; replaying a code or refresh token |
| Fail closed | Senders refuse to "mock" in production | A misconfigured deploy printing OTPs to logs |
| Strategy (provider chain) | `sms.ts` | Vendor lock-in; easy switching between Fast2SMS, MSG91 and Twilio |
| Adapter (legacy routes) | `/api/auth/otp/send`, `/verify-otp` | Breaking the React Native app |
| Short-lived capability token | `signupToken` | Creating accounts for identifiers that were not verified |

Not used on purpose: queues/outbox (the send is synchronous and the user waits for it), CQRS/Saga, Redis.

## 4. AI skill mapping

**No LLM or ML is used.** Every step is deterministic (crypto, rules, database writes), and a model would add risk without adding value here (rule 3: deterministic before generative). The tool catalogue below is the HTTP API.

| Endpoint | Read/Write | Auth | Side effects | Timeout |
|---|---|---|---|---|
| `POST /api/auth/otp/request` `{channel, identifier}` | W | none (rate-limited) | SMS/email, challenge upsert | 8 s provider |
| `POST /api/auth/otp/verify` `{challengeId, code, name?, role?, rememberMe?}` (legacy `{mobile, otp, name?}`) | W | challenge | may create user; sets cookies | — |
| `POST /api/auth/register` `{signupToken, name, role?, email?, mobile?}` | W | signup token | creates user; sets cookies | — |
| `POST /api/auth/login` `{login, password, rememberMe?}` | W | password | sets cookies | — |
| `POST /api/auth/refresh` | W | refresh cookie | rotates refresh token | — |
| `GET /api/auth/me` | R | access cookie / Bearer | — | — |
| `POST /api/auth/logout` | W | refresh cookie / body | revokes one session | — |
| `POST /api/auth/logout-all` | W | access token | revokes all sessions, bumps tokenVersion | — |

## 5. Execution logic

Challenge state machine: `pending → verified → consumed`, and `pending → locked` after 5 wrong codes or 5 sends. Codes expire after 5 min; documents are purged by TTL after about 30 min. Resends reuse the same `challengeId` with a new code and reset the attempt count; they are bounded by a 30 s cooldown, 5 sends per challenge, 5 sends per identifier per hour and 30 per IP per hour.

## 6. Validation and quality

- `__tests__/auth/otpAuth.test.ts` has **19 tests, all passing**. They cover:
  - one-step mobile registration
  - email registration via signup token, and that the token is single use
  - existing user on the register page gets signed in instead of a duplicate account
  - clash on the optional second contact, without burning the token
  - no enumeration from the request step
  - attempt countdown and lock
  - 12 parallel guesses still stop at 5 or fewer attempts
  - single-use code
  - expiry
  - resend cooldown
  - hourly limit with Retry-After
  - legacy mobile body
  - malformed input
  - logout revokes the session
  - refresh rotation and replay rejection
  - logout of all devices
  - open-redirect guard
- `next build` passes; all `/api/auth/*` routes are dynamic (λ).
- The tests use in-memory model fakes, because MongoDB could not be downloaded in the build sandbox. Run one manual pass against a staging Atlas database before rollout (checklist in §10).
- Accuracy benchmarks (rule 9) do not apply because there is no model.

## 7. Security

| Threat | Vector | Control |
|---|---|---|
| OTP brute force | Guess 000000–999999 | 5 attempts per code, counted atomically; lock; new code needed |
| SMS pumping / toll fraud | Scripted sends | 30 s cooldown, 5/hour per number, 30/hour per IP, Indian numbers only |
| Account enumeration | "Number not registered" replies | Same response for new and existing contacts |
| Code theft at rest | Database dump | HMAC-SHA256 with `OTP_PEPPER`; code never stored |
| Timing attack | Comparing codes | `crypto.timingSafeEqual` |
| Weak randomness | `Math.random` | `crypto.randomInt` |
| Token theft via XSS | localStorage | httpOnly, Secure, SameSite=Lax cookies (localStorage mirror kept temporarily; see follow-ups) |
| Session replay | Stolen refresh token | Rotation with atomic single use; revoke on logout; logout-all bumps `tokenVersion` |
| **Auth bypass (fixed)** | `/api/me` accepted any `demo-token-*` string | Removed |
| **Admin backdoor (fixed)** | Hard-coded `admin@kisaanmela.com/admin123` worked in production when the database was down | Demo logins require `ALLOW_DEMO_LOGIN=true` and non-production |
| Open redirect | `?redirect=//evil.com` | `safeRedirect` allows same-site paths only |
| Number squatting (fixed) | `otp_init` created unverified users | Removed (410); users are created only after verification |

## 8. Risks and degraded mode

| Failure | Likelihood | Impact | Detection | Mitigation |
|---|---|---|---|---|
| SMS DLT template rejected | Medium | No mobile sign-ups | `OTP_DELIVERY_FAILED` 502 rate | Use Fast2SMS's pre-approved OTP route first; email tab as fallback |
| Provider outage | Low–Medium | Slow or no codes | 502 spikes | Switch `OTP_SMS_PROVIDER` env var (no deploy needed beyond env) |
| Mongo down | Low | No login | 503 | Atlas M10+ with an India region; existing sessions keep working until their access token expires |
| Old `mobile_1` index | High on the first email sign-up | Second email-only sign-up fails (E11000) | — | **Run `scripts/migrate-auth-indexes.mjs` before deploying** |

## 9. Operations and cost

All figures are estimates in INR.

- **Alerts (Vercel log drains):** OTP 502 rate > 5% over 15 min; 429 rate > 20%; verify success < 70%.
- **SMS:** about ₹0.15–0.30 per OTP on Indian bulk/OTP routes, depending on provider and plan. At 1,000 sign-ins a day that is about ₹4,500–9,000 a month.
- **Email:** Amazon SES costs about $0.10 per 1,000 emails, so close to nothing.
- **Infrastructure:** Mongo and Vercel are already paid for; the extra load is negligible.
- **Build:** about 3–4 engineer-days (done here) plus 1 day of staging QA and DLT setup.
- **Top cost lever:** default to email or a WhatsApp OTP where the user has one; keep the 30 s cooldown.

## 10. Roadmap

```mermaid
gantt
  dateFormat YYYY-MM-DD
  title Rollout
  section Week 1
  DLT template + provider keys + SMTP        :a1, 2026-12-07, 3d
  Run index migration on staging; QA checklist :a2, after a1, 2d
  section Week 2
  Production deploy (env first, then code)   :b1, 2026-12-14, 1d
  Watch OTP metrics 7 days                   :b2, after b1, 7d
  section Later
  Move pages off localStorage token          :c1, 2026-12-22, 4d
  Hindi/Marathi/Punjabi strings for auth UI   :c2, after c1, 3d
```

**Exit gates:**
- Staging: SMS and email codes arrive in under 30 s; register, login, logout and logout-all work; the React Native app still logs in.
- Production: delivery ≥ 97% and verify success ≥ 90% over 7 days.

**Staging QA checklist:**
1. Register by mobile.
2. Register by email.
3. Log in an existing user by each channel.
4. Enter 5 wrong codes, then confirm the lock.
5. Resend within 30 s and confirm it is blocked.
6. Log out, then confirm the browser Back button shows the login page.
7. Log out of all devices from a second browser and confirm the first one is signed out within 15 min.
8. Log in with the React Native app.

## 11. Screens

Production build, 390×844, API mocked. Full set in `docs/auth-screens/`.

| Login (mobile) | Wrong code | New user | Register (email) |
|---|---|---|---|
| ![](auth-screens/01-login-mobile.png) | ![](auth-screens/03-login-code-wrong.png) | ![](auth-screens/04-login-new-user-profile.png) | ![](auth-screens/05-register-details.png) |

Account menu: ![](auth-screens/07-account-menu-logout.png)

## 12. Open questions

1. Is the Spring Boot service (`backend-spring`) deployed anywhere that real users depend on? This change stops the web app from calling it.
2. Which SMS provider and DLT sender ID do you already have? `setup-fast2sms-complete.sh` suggests Fast2SMS.
3. Should WhatsApp OTP be added as a third channel? It is cheaper per message in India, and the old login page had a "Try WhatsApp" button.
4. Should password login stay, or should the site go OTP-only?

## 13. Technical skills applied

```mermaid
flowchart TB
  F["Frontend & Data: Next.js 14 App Router · React · TypeScript · Tailwind · MongoDB/Mongoose"]
  B["Backend: Node.js route handlers · REST · OAuth2-style JWT access + rotating refresh"]
  C["Cloud & DevOps: Vercel · MongoDB Atlas · SMTP (SES) · CI jest"]
  G["Guardrails band: rate limits · HMAC OTP · atomic CAS · fail-closed senders · open-redirect guard"]
  F --> B --> C
  G -.-> F & B & C
```

| Skill group | Used (where) | Optional (when) | Not used (why) |
|---|---|---|---|
| GenAI & Agents | — | — | No judgment or language task; deterministic rules suffice |
| RAG & Retrieval | — | — | No document retrieval |
| Evaluation & Guardrails | Golden-style test suite (§6); abuse guardrails (§7) | Prompt-injection defence / PII redaction if an AI chatbot later reads user data | No LLM |
| ML | — | Fraud scoring of sign-ups at large volume | Rules are sufficient at this scale |
| Backend & Events | Node.js, REST, JWT (§2, §4) | Transactional outbox if sends move to a queue | Kafka/CQRS/Saga: Small tier |
| Cloud & DevOps | Vercel, Atlas, SES, CI (§2, §9) | AWS Lambda/ECS if moved off Vercel | Terraform/EKS: not needed |
| Frontend & Data | Next.js, React, TypeScript, MongoDB (§2, §11) | Redis for rate limits above 50 req/s | Elasticsearch, WebSockets: not needed |
| System design & UX | Flow, deployment and sequence diagrams; screens (§2, §11) | Figma-style clickable prototype | Real pages were built instead |

> All costs, timelines and accuracy targets in this document are planning estimates, not measured results.

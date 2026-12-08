# KisaanMela — Architecture

## Overview

KisaanMela is a monorepo cattle & livestock marketplace for Indian farmers. The platform targets Punjab, Haryana, UP, and Bihar with Punjabi/Hindi/English support.

```
animalmela-monorepo/
├── web-frontend/      # Next.js 14 App Router (primary)
├── mobile/            # React Native + Expo 51
├── backend/           # NestJS (marketplace-api — Postgres)
├── backend-spring/    # Spring Boot (legacy)
├── shared/            # Shared TypeScript types
├── docs/              # Architecture decisions & specs
└── packages/          # (future) api-contract, ui-kit
```

---

## Web Frontend (Next.js 14)

### Runtime & Hosting
- **Framework:** Next.js 14 App Router
- **Hosting:** Vercel Hobby (free tier → Vercel Pro at scale)
- **Database:** MongoDB Atlas M0 (free) via Mongoose
- **Auth:** JWT + OTP (FAST2SMS / Twilio fallback)
- **Storage:** Cloudflare R2 for media uploads
- **Cache:** Upstash Redis (free 10k req/day) for rate limiting

### Key directories
```
web-frontend/src/
├── app/                   # App Router pages & API routes
│   ├── api/               # 76 API route handlers
│   │   ├── auth/          # OTP → JWT issue/refresh
│   │   ├── marketplace/   # Listings CRUD + leads
│   │   └── state-rules/   # State-level cattle compliance
│   ├── marketplace/       # Buyer-facing marketplace pages
│   │   ├── livestock/     # Livestock listings (SSR + ISR)
│   │   ├── equipment/     # Equipment listings
│   │   └── my-listings/   # Seller approval dashboard
│   └── (auth)/            # Login / Register
├── components/            # Shared UI components
├── i18n/                  # en.ts / hi.ts / pa.ts translation maps
├── lib/
│   ├── models/            # Mongoose models (MongoDB)
│   ├── auth.ts            # JWT helpers
│   ├── errors.ts          # AppError hierarchy
│   ├── logger.ts          # Structured server-side logger
│   └── localListings.ts   # localStorage approval pipeline (demo)
└── middleware.ts          # Auth guard, CORS, rate-limit
```

### Data flow — Listing creation
```
Seller fills form
  → POST /api/marketplace/livestock  (or equipment)
  → Mongoose save to Atlas
  → simulateReview() mirrors to localStorage (demo)
  → 2s: status → under_review
  → 6s: status → approved
  → Appears on /marketplace/livestock (ISR revalidate: 60s)
```

### SSR / ISR strategy
- Listing detail pages (`/marketplace/livestock/[id]`) are Server Components with `revalidate: 60` — fresh for SEO, cheap on the DB.
- Interactive parts (SaveButton, LeadForm, ImageGallery) are extracted to `ListingDetailClient.tsx` (`'use client'`).
- `generateMetadata()` and JSON-LD Product schema on each detail page.

---

## Mobile (React Native + Expo 51)

### Stack
- **Framework:** Expo SDK 51 / React Native 0.74
- **Routing:** Expo Router v3 (file-based, matches Next.js mental model)
- **State:** Zustand
- **Offline DB:** WatermelonDB (instead of spec's Drift — team knows JS)
- **Auth:** JWT stored in `expo-secure-store`
- **Push:** Expo Notifications → Firebase FCM
- **API:** `mobile/src/api/client.ts` — typed wrapper with SecureStore JWT injection

### Key directories
```
mobile/src/
├── app/           # Expo Router screens
├── api/           # client.ts — typed API wrapper
├── components/    # Shared RN components
├── store/         # Zustand slices
└── i18n/          # Mobile translation strings
```

---

## Backend Services

### NestJS (backend/marketplace-api)
- **Purpose:** Buyer↔Seller chat (Phase 2), advanced search
- **DB:** PostgreSQL + PostGIS (geo radius search)
- **ORM:** Prisma
- **Status:** Scaffolded, not yet in production

### Spring Boot (backend-spring)
- **Purpose:** Legacy vendor management
- **DB:** PostgreSQL
- **Status:** Dev-only, not deployed

---

## Infrastructure (Free Tier)

| Service | Provider | Free Limit | Monthly Cost |
|---|---|---|---|
| Hosting | Vercel Hobby | 100 GB bandwidth | ₹0 |
| Database | MongoDB Atlas M0 | 512 MB storage | ₹0 |
| Media | Cloudflare R2 | 10 GB storage | ₹0 |
| Cache/Rate-limit | Upstash Redis | 10k req/day | ₹0 |
| OTP SMS | FAST2SMS | Pay-as-you-go | ~₹270/month |
| **Total** | | | **~₹270/month** |

### AWS migration path (at ~1000 users)
1. MongoDB Atlas M0 → Atlas M10 (or DocumentDB)
2. Vercel Hobby → Vercel Pro (or ECS Fargate)
3. Add RDS PostgreSQL + PostGIS for geo search
4. CloudFront + S3 for media

---

## Security

| Concern | Approach |
|---|---|
| JWT | HS256, 15-min access + 7-day refresh; refresh stored as SHA-256 hash |
| OTP | 1 OTP per phone per 60 seconds (rate-limited in middleware) |
| CORS | Prod: `kisaanmela.com` only; Dev: `localhost:3000` |
| Env secrets | `.env.production` / `.env.development` gitignored |
| OAuth | Facebook/Google handlers deleted (no server-side token verification existed) |
| State rules | Haryana: block interstate export; UP: permit required for bulls |

---

## State Compliance Rules

Governed by `StateRule` Mongoose model and seeded via `scripts/seed-state-rules.mjs`.

| State | Animal | Rule |
|---|---|---|
| Haryana | Cow | `block_interstate_export` |
| Haryana | All | `require_purpose_declaration` |
| UP | Cow | `require_purpose_declaration` |
| UP | Bull | `require_permit` |
| Punjab | All | `info_only` |
| Bihar | All | `info_only` |

---

## i18n

Three languages supported:
- `en.ts` — English (default)
- `hi.ts` — Hindi
- `pa.ts` — Punjabi (Gurmukhi script) — pilot for Punjab/Haryana market

Type safety enforced: `type Messages = typeof en` in each translation file.

---

## ADRs

See [`decisions.md`](./decisions.md) for:
- ADR-001: React Native over Flutter
- ADR-002: MongoDB Atlas (keep) + PostgreSQL (NestJS only)
- ADR-003: NestJS consolidation deferred until after MVP

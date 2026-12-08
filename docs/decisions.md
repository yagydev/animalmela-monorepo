# Architecture Decisions

## ADR-001 — Mobile: React Native instead of Flutter

**Date:** 2026-12-09  
**Status:** Decided

### Context
The original build spec (Livestock OS) specified Flutter + Riverpod + Drift for the mobile app. The existing codebase already has a working React Native + Expo app at `/mobile`.

### Decision
**Keep React Native + Expo.** Do not migrate to Flutter.

### Reasons
- Existing code already written in React Native (Expo SDK 49+)
- Team knows JavaScript/TypeScript — no Dart learning curve
- Shared logic possible between web (Next.js) and mobile (React Native) using same packages
- Expo Router gives file-based routing matching Next.js mental model
- Expo EAS handles OTA updates — faster patch cycle than Flutter

### Consequences
- Use **WatermelonDB** instead of Drift for offline-first local DB
- Use **Zustand** instead of Riverpod for state management
- Use **Expo Notifications** → Firebase FCM instead of Flutter FCM plugin
- Flutter-specific spec sections (Drift, Riverpod) are ignored

---

## ADR-002 — Database: MongoDB Atlas (keep) + PostgreSQL (NestJS only)

**Date:** 2026-12-09  
**Status:** Decided

### Decision
- Keep **MongoDB Atlas M0** (free) for all current Next.js API routes
- Keep **PostgreSQL + Prisma** only inside `backend/marketplace-api` (NestJS)
- Migrate everything to PostgreSQL when user count justifies it (Phase: AWS migration at 1000 users)

---

## ADR-003 — Backend: Consolidate to NestJS (deferred)

**Date:** 2026-12-09  
**Status:** Deferred

### Decision
Three backends exist (Express, NestJS+Prisma, Spring Boot). Consolidation to a single NestJS monolith is the target but deferred until after MVP launch. Priority is features first, consolidation second.

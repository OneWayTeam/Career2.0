# Career Navigator 2.0 — Web Application (`apps/web`)

## Status: Intentionally Deferred

The Web application (Next.js App Router) is fully architected in [docs/WEB_ARCHITECTURE.md](../../docs/WEB_ARCHITECTURE.md) and shares the same domain foundation (`@career-nav/design-tokens`, `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`).

Implementation of `apps/web` is intentionally deferred until the Expo React Native mobile application (`apps/mobile`) is complete. All shared packages are kept strictly platform-independent (zero React Native / Expo / DOM imports) so `apps/web` can consume them directly when Phase 4 begins.

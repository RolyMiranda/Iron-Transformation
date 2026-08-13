---
name: Artifact runtime dependencies
description: Monorepo artifacts must declare every package imported by their production entrypoint.
---

Production artifact installs can prune packages that are available only through the workspace root, even when local development resolves them successfully.

**Why:** the published API started locally but failed with `ERR_MODULE_NOT_FOUND` because Stripe runtime packages were declared only at the workspace root rather than in the API artifact.

**How to apply:** declare each runtime import in the consuming artifact's `dependencies`, keep the lockfile synchronized, and test the artifact's production entrypoint after installation before publishing. Bundle external packages that do not require runtime assets; keep packages such as `stripe-replit-sync` external only when their migration files must remain available.
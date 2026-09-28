---
name: Artifact runtime dependencies
description: Monorepo artifacts must declare every package imported by their production entrypoint.
---

Production artifact installs can prune packages that are available only through the workspace root, even when local development resolves them successfully.

**Why:** a published API can start locally but fail with `ERR_MODULE_NOT_FOUND` when a runtime package is declared only at the workspace root instead of the consuming artifact.

**How to apply:** declare each runtime import in the consuming artifact's `dependencies` with `pnpm --filter @workspace/<artifact> add <package>`, keep the lockfile synchronized, and test the artifact's production entrypoint after installation before publishing. Bundle external packages only when they do not require runtime assets.
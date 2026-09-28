---
name: pnpm overrides and lockfile
description: Keep workspace dependency overrides serialized and enforced by pnpm's lockfile.
---

For this monorepo, overrides placed only in `pnpm-workspace.yaml` appeared in `pnpm config get` but did not show up in the lockfile's effective override list. Security version overrides belong in the root `package.json` under `pnpm.overrides`.

**Why:** Moving the overrides into the root package configuration updated the lockfile and installed dependency tree; builds and tests then passed with the patched transitive versions.

**How to apply:** After changing overrides, run `pnpm install --lockfile-only --resolution-only`, inspect the lockfile's top-level `overrides` and package snapshots, then run a normal install and verify the resolved graph with `pnpm why`.
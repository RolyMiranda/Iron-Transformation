---
name: Generated client naming
description: Avoid collisions between Orval-generated exports and handwritten client helpers.
---

Generated API schemas and operations are re-exported from the client package. Handwritten helpers must use distinct names from generated schemas, operation functions, and hooks.

**Why:** Code generation can succeed while the workspace typecheck fails with duplicate exported members.

**How to apply:** After changing OpenAPI, run codegen before adding or renaming handwritten client types and helpers; check the generated barrels for the names being introduced.
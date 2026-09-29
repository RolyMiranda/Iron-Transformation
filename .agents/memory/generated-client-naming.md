---
name: Generated client naming
description: Avoid collisions between Orval-generated exports and handwritten client helpers.
---

Orval's Zod output can expose the same operation-parameter type from both its operation and schema barrels. Re-export generated operations normally, but explicitly allow-list any model types needed from the schema barrel instead of star-exporting both.

**Why:** Code generation can succeed while the workspace typecheck fails with TS2308 duplicate exports, and the generator may rewrite its barrel during regeneration.

**How to apply:** Run the complete codegen command after OpenAPI changes and keep the schema-barrel allow-list as a post-generation step. Check generated exports before adding handwritten client types or helpers.
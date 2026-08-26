---
name: OpenAPI numeric types with generated Zod
description: Compatibility rule for numeric fields in the workspace OpenAPI-to-Zod codegen.
---

Use `number` rather than OpenAPI `integer` for new generated API numeric fields when targeting the installed Zod 3 generator.

**Why:** The installed generator emits `zod.int()` for `integer`, but Zod 3.25 does not expose that top-level API, so library typechecking fails after codegen.

**How to apply:** If a new contract field must be an integer, enforce integer validation in the server schema while keeping the OpenAPI field compatible with the current generator, or upgrade the generator and Zod together.
---
name: Merchant Center catalog preparation
description: Product data is prepared for a future Merchant Center feed without connecting Google or fabricating identifiers.
---

The catalog should store stable SKU, brand, bilingual descriptions, condition, availability, identifier flags, and optional GTIN/MPN/category fields before any feed is generated. Handmade products may legitimately use `identifier_exists=false`; never invent a GTIN. Confirm the SKU convention and brand before backfilling existing shop products.

**Why:** Merchant Center feed requirements are stricter than the storefront model, and incorrect identifiers can create disapprovals or make future catalog synchronization unsafe.

**How to apply:** Keep catalog preparation, approval of existing product metadata, and feed generation as separate steps. Derive public links and images from canonical product data, and preserve pickup-only logistics rather than inventing shipping values.
---
name: Merchant Center catalog preparation
description: Product data is prepared for a future Merchant Center feed without connecting Google or fabricating identifiers.
---

The catalog should store stable SKU, brand, bilingual descriptions, condition, availability, identifier flags, and optional GTIN/MPN/category fields before any feed is generated. Handmade products may legitimately use `identifier_exists=false`; never invent a GTIN. Confirm the SKU convention and brand before backfilling existing shop products.

Public catalog pages may use Product structured data based on the real item name, images, description, and identifiers. Quote-only designs must not receive an Offer; priced shop products may include one only with a current real price, and availability must come from inventory or an explicit status. Do not add reviews or ratings unless verified reviews are actually published. Structured data improves eligibility but does not guarantee indexing or rich-result display.

**Why:** Merchant Center feed requirements are stricter than the storefront model, and incorrect identifiers can create disapprovals or make future catalog synchronization unsafe.

**How to apply:** Keep catalog preparation, approval of existing product metadata, and feed generation as separate steps. Derive public links and images from canonical product data, preserve pickup-only logistics rather than inventing shipping values, and check Search Console after publishing instead of promising rankings.
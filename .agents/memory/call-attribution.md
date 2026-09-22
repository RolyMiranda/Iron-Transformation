---
name: Call attribution and privacy
description: Google Ads call reporting is the source for ad calls; public phone clicks remain intent-only
---

For calls attributed to ads, use the official Google Ads `call_view` report as the source of truth. It can provide call status, duration, dates, tracking location, country/area indicators, and campaign relationships. It does not provide the full caller number or recording audio through the API, so never invent a phone number or audio player. Public `phone_click` events remain intent signals, not confirmed calls or conversions.

**Why:** A click does not prove that a call was placed, answered, or commercially useful, and phone numbers are direct identifiers.

**How to apply:** Keep public analytics pseudonymous; display Google Ads call data only after an authenticated live query, preserve the distinction between Ads-reported conversions and site clicks, and require an explicit admin decision before importing any separate conversion.
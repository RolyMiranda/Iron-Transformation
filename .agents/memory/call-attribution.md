---
name: Call attribution and privacy
description: Voice calls need provider webhooks and tracking numbers; public phone clicks are only intent signals.
---

Real call conversion data must come from a signed Twilio Voice webhook, not from a browser `tel:` click. Use separate tracking numbers when source attribution matters, keep the caller phone encrypted/masked, and treat duration-based qualification as an editable review signal rather than a confirmed sale.

**Why:** A click does not prove that a call was placed, answered, or commercially useful, and phone numbers are direct identifiers.

**How to apply:** Keep public analytics pseudonymous; link qualified calls to GCLID/campaign metadata only when available, and require an explicit admin decision before importing a conversion into Google Ads.
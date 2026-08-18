---
name: Google Ads integration
description: Security and operational decisions for the official Google Ads API connection.
---

The Google Ads integration uses the official OAuth flow and treats the refresh token as a server secret: it is encrypted at rest with a key derived from the existing session secret, and it is never returned to the admin UI or logs.

**Why:** Google Ads credentials can read and change paid campaigns. A token exposed in settings or an automatically applied recommendation would create avoidable account and spend risk.

**How to apply:** Keep reporting and AI recommendations read-first. Any campaign status or budget mutation must be an allowlisted server-side operation with an explicit administrator confirmation.
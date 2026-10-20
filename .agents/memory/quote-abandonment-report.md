---
name: Quote abandonment report
description: Privacy and interpretation rules for per-flow quote abandonment timelines.
---

Treat every report row as one anonymous quote attempt, not an identified person. A short pseudonymous flow alias is only a way to distinguish attempts. The ordered trail may contain allowlisted event names, stages, known step labels, and timestamps only.

Never return or persist contact details, form responses, notes, photos or photo counts, upload paths, raw errors, or customer-specific paths in this analytics report. Keep consent gating and historical conversion metrics separate from the abandonment trail.

Separately from analytics, the quote configurator saves a server-side draft as soon as the visitor starts the form, including entered contact details. The form tells visitors about this before collecting contact information. Admins can view drafts, abandoned drafts trigger a generic alert after 30 minutes, and drafts expire after 30 days. This storage is not consent to call.

A voluntary callback still requires explicit consent for a manual phone call. That consent does not authorize automated calls or SMS; never link callback consent or customer records to the anonymous analytics trail with a flow ID.

**Why:** The user wants every started quote form saved for staff follow-up, while analytics remains anonymous and callback permission remains distinct from draft storage.

**How to apply:** When changing quote funnel capture or reporting, preserve anonymous per-flow grouping and never join analytics to quote drafts or customers. Keep server-side draft storage, its customer notice, admin visibility, 30-minute generic alert, and 30-day expiry separate from callback consent.
---
name: Quote abandonment report
description: Privacy and interpretation rules for per-flow quote abandonment timelines.
---

Treat every report row as one anonymous quote attempt, not an identified person. A short pseudonymous flow alias is only a way to distinguish attempts. The ordered trail may contain allowlisted event names, stages, known step labels, and timestamps only.

Never return or persist contact details, form responses, notes, photos or photo counts, upload paths, raw errors, or customer-specific paths in this analytics report. Keep consent gating and historical conversion metrics separate from the abandonment trail.

Separately from analytics, the quote configurator saves a server-side draft as soon as the visitor starts the form, including entered contact details. Require a name and valid phone number before showing project choices, and show the draft-storage notice before collecting them. Admins can view each draft's name and phone; abandoned drafts trigger a generic alert after 30 minutes, and drafts expire after 30 days. This storage is not consent to call.

The business owner decides whether to manually follow up using the contact details in an abandoned draft; do not ask the owner for a second approval. The assistant must not place calls on the owner's behalf. Never link quote drafts or customers to the anonymous analytics trail with a flow ID.

**Why:** The user has repeatedly said they need to identify people who start but abandon a quote, and that they decide whether to contact them manually. Contact fields placed later in the form left early attempts without a usable follow-up path. Analytics must remain anonymous.

**How to apply:** When changing quote funnel capture or reporting, require identity/contact before project selection, preserve anonymous per-flow grouping, and never join analytics to quote drafts or customers. Keep server-side draft storage, its customer notice, admin visibility, 30-minute generic alert, and 30-day expiry. Do not initiate manual outreach for the owner.
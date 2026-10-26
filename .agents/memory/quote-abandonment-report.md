---
name: Quote abandonment report
description: Privacy and interpretation rules for per-flow quote abandonment timelines.
---

Treat every report row as one anonymous quote attempt, not an identified person. A short pseudonymous flow alias is only a way to distinguish attempts. The ordered trail may contain allowlisted event names, stages, known step labels, and timestamps only.

Never return or persist contact details, form responses, notes, photos or photo counts, upload paths, raw errors, or customer-specific paths in this analytics report. Keep consent gating and historical conversion metrics separate from the abandonment trail.

Separately from analytics, the quote configurator saves a server-side draft as soon as the visitor starts the form, including entered contact details. Put name and phone as ordinary fields at the start of the quote form, not as a separate gate, question, or continue step. Keep public quote forms free of extra notices, SMS consent checkboxes, and automated follow-up calls; the backend must not record SMS/voice consent for these requests. Admins can still make calls manually when they decide to. Admins can view each draft's name and phone; abandoned drafts trigger a generic alert after 30 minutes, and drafts expire after 30 days.

The business owner decides whether to manually follow up using the contact details in an abandoned draft; do not ask the owner for a second approval. The assistant must not place calls on the owner's behalf. Never link quote drafts or customers to the anonymous analytics trail with a flow ID.

**Why:** The user wants ordinary contact fields at the beginning of the quote form, no extra notices, and no automated follow-up calls. The owner decides whether to contact people manually. Analytics must remain anonymous.

**How to apply:** When changing quote funnel capture or reporting, place identity/contact fields first in the normal form, preserve anonymous per-flow grouping, and never join analytics to quote drafts or customers. Keep server-side draft storage, admin visibility, 30-minute generic alert, and 30-day expiry. Never trigger automated calls or SMS from public quote requests; do not initiate manual outreach for the owner.
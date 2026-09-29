---
name: Quote abandonment report
description: Privacy and interpretation rules for per-flow quote abandonment timelines.
---

Treat every report row as one anonymous quote attempt, not an identified person. A short pseudonymous flow alias is only a way to distinguish attempts. The ordered trail may contain allowlisted event names, stages, known step labels, and timestamps only.

Never return or persist contact details, form responses, notes, photos or photo counts, upload paths, raw errors, or customer-specific paths in this analytics report. Keep consent gating and historical conversion metrics separate from the abandonment trail.

**Why:** Admins need to see where a quote attempt stopped, but the report is operational analytics—not a customer record or a follow-up lead list.

**How to apply:** When changing quote funnel capture, aggregation, or admin display, preserve anonymous per-flow grouping and the allowlist boundary; do not add a join to quote/customer records.
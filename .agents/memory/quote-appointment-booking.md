---
name: Quote appointment booking
description: Durable safety rules for quote-linked site visit scheduling.
---

Public quote booking uses the internal appointment table as the calendar of record, re-checks booked appointments while holding a per-quote transaction lock, and permits at most one morning and one afternoon visit per day. Admin responses must never expose the signed booking token or its hash.

**Why:** The site needs a self-contained booking flow that does not fail when an external calendar connector is unavailable, while still preventing two visitors from taking the same daily period and keeping private links safe.

**How to apply:** Keep the final availability check inside the database transaction, keep booking links signed with the session secret and single-use after confirmation, and return only redacted appointment records from admin APIs.
---
name: Quote appointment booking
description: Durable safety rules for quote-linked site visit scheduling.
---

Public quote booking must re-check both Google Calendar busy intervals and the internal booked appointments while holding a per-quote transaction lock. Admin responses must never expose the signed booking token or its hash.

**Why:** A public invitation can remain open while another visitor or calendar event changes the slot, and exposing token material would make a private booking link easier to attack.

**How to apply:** Preserve the final availability check immediately before creating the calendar event, keep booking links signed with the session secret, and return only redacted appointment records from admin APIs.
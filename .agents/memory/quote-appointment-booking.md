---
name: Quote appointment booking
description: Durable safety rules for quote-linked site visit scheduling.
---

Public quote booking uses the internal appointment table as the calendar of record, re-checks booked appointments while holding a transaction-scoped local-date lock shared by quote submission and booking-link flows, and permits at most one morning and one afternoon visit per day. Admin responses must never expose the signed booking token or its hash.

The main quote form offers a direct visit-time choice before submission. A selected slot is committed with the quote and order; if no time works, the customer can request personal coordination instead. Do not use the delayed appointment-invitation email as the primary booking step.

Older quick-quote entry points may continue using the delayed invitation until they adopt the explicit preference field. Preserve that compatibility deliberately rather than removing invitations globally.

**Why:** Email invitations proved unreliable for arranging the first visit, and a lock keyed only to one quote cannot protect two different quotes from taking the same daily period. Direct selection plus a shared date lock keeps the reservation tied to a successfully created quote/order without requiring email delivery.

**How to apply:** Keep the final availability check inside the database transaction, use the same local-date lock in every public booking path, queue an invitation only for callers that have not declared their appointment choice, keep booking links signed with the session secret and single-use after confirmation, and return only redacted appointment records from admin APIs.
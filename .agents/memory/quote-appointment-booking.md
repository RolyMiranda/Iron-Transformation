---
name: Quote appointment booking
description: Durable safety rules for quote-linked site visit scheduling.
---

Public quote booking uses the internal appointment table as the calendar of record, re-checks booked appointments while holding a transaction-scoped local-date lock shared by quote submission and booking-link flows, and permits at most one morning and one afternoon visit per day. Admin responses must never expose the signed booking token or its hash.

All public quote forms let the customer optionally propose an available visit slot. The team’s weekday phone follow-up is a fixed next step, not a customer-selectable contact option. A proposed slot is committed with the quote and order, then confirmed by phone.

Voice-captured leads may have an internal appointment placeholder so Laura can read availability and book through the shared lock, but capturing an email during a call does not itself request an email booking invitation. Keep this separate from the legacy delayed invitation for public quote submissions.

For the main quote flow, a selected slot is held in the calendar but remains a request until the Iron Transformation team confirms it. Do not promise a separate manual confirmation call within 24 business hours; the quote already has its own automated follow-up, and that call does not itself confirm the visit. Booking-link appointments retain their existing immediate-confirmation behavior.

After a public quote succeeds, the customer-facing receipt should recap only the details that form collected, including the location fields available on that form and reference images actually selected or uploaded. Localize the receipt to the page language and omit empty fields; never infer a street address or show unrelated gallery images.

The API keeps its legacy delayed-invitation fallback only for callers that omit an appointment preference. Preserve that compatibility deliberately rather than removing invitations globally.

**Why:** Email invitations proved unreliable for arranging the first visit, and a lock keyed only to one quote cannot protect two different quotes from taking the same daily period. Direct selection plus a shared date lock keeps the reservation tied to a successfully created quote/order without requiring email delivery. Phone confirmation avoids presenting an internally held request as a final customer confirmation.

**How to apply:** Keep the final availability check inside the database transaction, use the same local-date lock in every public booking path, show optional slot selection and pending-until-confirmed status on public quote forms and their emails, queue an invitation only for callers that have not declared their appointment choice, keep booking links signed with the session secret and single-use after confirmation, and return only redacted appointment records from admin APIs.

**Why:** A caller sharing an email to capture a project lead has not necessarily consented to a second contact channel; call consent is not email consent.

**How to apply:** For voice leads, prepare the internal booking record without scheduling the generic email invitation. Preserve existing invitation behavior for public quote flows, and send a booking confirmation email only when an address is available.

**Why:** Customers need to verify what was submitted—especially the project location and reference images—while public forms collect different amounts of location detail and must not imply information they never provided.

**How to apply:** Retain each form's submitted state after success, render its actual address/city/ZIP fields and selected or uploaded image URLs in the receipt, hide blank values, and keep all receipt copy in the current page language.
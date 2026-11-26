# Contractor prospect list

## Use

Open **Radar de Obras → Contratistas**. The list contains businesses linked to compatible, non-dismissed permits from the last 90 days, not every saved contact or property owner.

- Filter by permit authority, contact availability, company, license, city, email or phone.
- Download the matching list as CSV, or select visible businesses with email and export only that selection.
- Changing a filter clears the selection so hidden contacts cannot be added accidentally.
- **Crear borrador** uses the existing email marketing module. It does not send or subscribe anyone. Public contacts retain unknown consent unless the existing marketing record says otherwise; unsubscribed/blocked contacts cannot be selected in this list.
- CSV includes business/license, city/permit authority, published contacts, website, compatible-work count, score, dates, evidence URLs and consent status. Formula-like content is escaped for spreadsheet safety.

The downloadable files supplied in chat are a point-in-time extract. The admin list and its CSV export always read the latest saved results.

## Automatic processing

The API continuously drains pending batches, prioritizing Pinellas, then Clearwater and Polk, followed by the remaining sources. It no longer stops after one small batch or waits ten minutes between batches.

Per-permit attempts and per-company contact checks are persisted. A database advisory lock prevents two processes from discovering the same batch simultaneously. Work interrupted while searching becomes retryable after fifteen minutes; failed/not-found lookups are normally retried daily, not hammered repeatedly. Known source blocks and search-provider quotas are respected.

The worker requires the API to remain running. Closing the admin page does not stop it; suspending/stopping the development server does. Pending work resumes after the API starts again. Publishing code is a separate owner action.

## Evidence and limits

Only the official contractor section is used. Owners, applicants and personal qualifiers are not substituted for a contractor. Company identity must match the business website before a published role email/telephone is accepted. A missing contact remains missing; an address is never guessed.

This list does not claim deliverability, permission for bulk campaigns, current license validity or complete municipal coverage. In particular, St. Petersburg remains a separate unavailable source, and report-based permits without coordinates still cannot appear as map pins.

## Verification

```sh
node --experimental-strip-types --test artifacts/api-server/src/lib/radarProspectCsv.test.ts
pnpm --filter @workspace/scripts exec tsx --test ../artifacts/api-server/src/lib/radarBusinessContacts.test.ts
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/src/scripts/radarProspectsCheck.ts
```

The last command uses configured development admin access without printing credentials, verifies authenticated/anonymous exports and filters, and saves two current CSV extracts under ignored `generated-artifacts/radar-prospects/`. It never sends messages or changes consent.

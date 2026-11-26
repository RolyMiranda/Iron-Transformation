# Wholesale ornaments — first launch

## Where to work

- `/admin/wholesale`: variants/prices, readiness, capacity, batches, workshop orders and pickup signatures.
- `/wholesale`: bilingual made-after-payment catalog and cart.
- The buyer receives a private tracking URL from checkout. Keep that link private.
- Orders also appear in the existing unified order list as **Wholesale**. They do not create project quote dossiers.

## Current safety boundary

This release **only permits Stripe test-mode checkout and refunds**. Switching “enabled” on in the wholesale configuration enables **test purchases**, not live sales. A live Stripe connection is rejected. Existing pay-at-pickup reservations, their 48-hour expiration rule, stock, quote projects and Merchant Center feed are not converted.

No business models or commercial numbers are seeded. The labelled automated test fixtures are paused after testing; paid test orders remain in history as test records, not real sales.

## Required owner configuration

1. Explicitly select up to ten real models, their variants and any linked technical sheets.
2. Supply SKU, EN/ES names and descriptions, material, dimensions, weight, public images and actual minutes per piece.
3. Enter actual unit and pack prices. Amounts displayed in administration are USD; Stripe and accepted snapshots use integer cents.
4. Enter available workshop minutes, working days, holidays, finish days and safety days. New promises start on the next working day. Previously accepted dates stay fixed. Unfinished overdue work is carried forward when planning new orders.
5. Enter pickup address/hours, EN/ES policies and the tax rate approved by the owner/accountant. No tax exemption is inferred from a certificate. Zero tax also requires explicit approval.
6. Approve catalog, policies and tax treatment; verify Stripe test readiness; then enable test purchasing.
7. Complete the test purchase and pickup process. A separate authorized live-launch change must enable real payments/refunds and validate transactional email, actual policies and tax registration.

No real five-order commercial validation has been claimed. Five completed test orders would not meet that business objective.

## Pricing policy

- Prices are attached to real Stripe Price IDs. No browser-supplied amount is trusted.
- Unit tiers count standalone physical units of the same variant, merged across duplicate cart rows.
- Packs have their own fixed price; pack discounts and unit-volume tiers never stack.
- Each accepted order preserves lines, price IDs, physical units, minutes, subtotal, tax, total, pickup policy, allocation and promised date.
- If prices, policies or the promised date change before checkout, the buyer must review a new estimate.
- Pending checkout reserves capacity before contacting Stripe. Network retries reuse the same provider idempotency key and cart reference.
- Before contacting Stripe, checkout persists a fixed one-hour creation expiration under the same capacity lock. This is independent of the initial reservation time and safely above Stripe's 30-minute minimum. Retries reuse those immutable parameters; saved holds adopt the actual provider expiration.
- A lost provider response is recovered by order identity before another create request. An old uncertain attempt is not recreated with a shorter/changed expiration. Capacity is not released merely because the local clock passed the hold time: reconciliation checks the provider, rereads the current lease under lock, and retains a five-minute margin for uncertain creation. A paid order never receives a legacy pickup-expiration timestamp.

## Payments and workshop

The managed webhook validates raw signed payloads and synchronizes Stripe data. The wholesale worker reads authenticated provider events and retrieves the corresponding payment before advancing pending → queued. A return URL, a pending/failed payment or an ordinary admin order-status update cannot authorize production.

The worker runs every 30 seconds while the API is running. “Reconcile payments” performs the same recovery manually. Keep the API running for reconciliation and email retries.

States:

`pending → queued → manufacturing → ready → collected`

Unpaid sessions may be cancelled/expired. A queued paid order can request a test refund; it passes through `refund_pending → refunded`. Cancellation/refund cannot start after manufacturing. Retries reuse the refund idempotency key; history is retained. Do not fulfill test orders physically.

Collection requires the recipient’s name and a handwritten signature. The generated signature file is stored in private App Storage, not in the database; its download route requires full administrator access.

## Existing email system

Status notifications enter a deduplicated transactional outbox and use the site's existing email transport. Failed deliveries retry up to six attempts with a ten-minute interval and are visible in the order detail.

**Test orders suppress actual delivery**, including retries, to prevent contacting real buyers during testing. No marketing campaigns or new email provider are installed. Before live rollout, verify the connected sender/address, delivery and tracking link delivery using an authorized controlled recipient.

## Verification commands

```sh
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/iron-transformation run typecheck
pnpm --filter @workspace/iron-admin-panel run typecheck
pnpm --filter @workspace/scripts run typecheck
node --experimental-strip-types --test artifacts/api-server/src/lib/wholesaleRules.test.ts
WHOLESALE_INTEGRATION_TEST=1 pnpm --filter @workspace/scripts exec tsx \
  ../artifacts/api-server/src/lib/wholesale.integration.test.ts
```

The opt-in integration test creates explicitly labelled Stripe test fixtures, verifies concurrent holds, duplicate requests, expiry, protected tracking and legacy isolation, then restores configuration and removes its unpaid local fixtures. It also verifies delayed initial creation, transport failure before request delivery, lost successful responses, and stale uncertain attempts against Stripe test mode. Never point it at production.

The browser-fixture helper is development-only:

```sh
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/src/lib/wholesaleFixture.ts setup
# Run the one end-to-end test.
pnpm --filter @workspace/scripts exec tsx ../artifacts/api-server/src/lib/wholesaleFixture.ts cleanup
```

The helper pauses its Stripe fixture and restores the original configuration only if nobody changed configuration during testing. Generated fixture backup data lives in ignored `generated-artifacts/`; it contains no credentials.

## Later phases (not part of this release)

Shipping/LTL/carrier labels; wholesale Merchant Center/Shopping rollout; approved wholesale accounts/private prices/credit/raw-material inventory/custom-order balances. No shipping provider, advertising spend or live publishing was activated.

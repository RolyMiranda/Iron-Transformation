---
name: Stripe connector transport
description: Compatibility of the current Replit Stripe connection with stripe-node and stripe-replit-sync.
---

The connected Stripe integration exposes authenticated HTTP through the connectors SDK, not an exportable secret key through the older connection-settings endpoint.

**Why:** The legacy credential template reported no secret key even though SDK requests successfully reached Stripe test mode. Reconnecting or asking the owner for an additional key would not solve that template mismatch.

**How to apply:** Follow the installed integration's SDK instructions. Use connector-authenticated transport for both direct Stripe operations and synchronization; do not treat a missing legacy settings key as a disconnected integration. Keep test-only safety checks in place until the owner separately authorizes a real launch.

Stripe product search is eventually consistent immediately after creation.

**Why:** A successful fixture creation was not immediately discoverable by search.

**How to apply:** Carry the returned product ID through the operation instead of searching for the newly created product.

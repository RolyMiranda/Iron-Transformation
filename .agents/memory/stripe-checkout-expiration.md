---
name: Stripe checkout expiration
description: External expiration requirements and safe recovery of uncertain checkout creation.
---

Stripe requires a Checkout Session expiration at least 30 minutes after provider creation. Never derive it by subtracting a margin from an earlier capacity reservation's expiration.

**Why:** Database work, provider calls and delayed retries consume that interval; a nominal 30-minute window can already be invalid when Stripe receives it, leaving a committed capacity hold without a usable checkout.

**How to apply:** Persist stable creation parameters before contacting Stripe, allow substantial time margin, align the hold to the provider's actual expiration, and recover uncertain sessions before retrying. Never extend/change expiration parameters under an existing idempotency key or release capacity while an earlier payable session could still exist. Include delayed creation and lost-response cases in provider test-mode verification.

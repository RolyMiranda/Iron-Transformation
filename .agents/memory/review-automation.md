---
name: Review request automation
description: Rules for automated Google review campaigns across installed projects and delivered shop orders.
---

Review campaigns are server-owned and idempotent: create one campaign per order when a project is installed or a shop order is delivered, then schedule at most one initial SMS and one reminder. The public page must send customers directly to the configured Google review URL first and keep private feedback optional.

**Why:** Browser-triggered creation could be skipped or duplicated, while asking for an internal review before Google risks suppressing honest public feedback. Products and installed projects also need separate timing and reporting.

**How to apply:** Keep order-state transitions and the periodic processor as the source of truth. Keep Twilio disabled until an explicit admin switch, valid sender, and successful provider response exist; preserve STOP opt-outs and delivery callbacks.
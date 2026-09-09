---
name: Google Voice manual communications
description: The communications channel is intentionally manual because Google Voice has no supported web API for SMS, calls, or call events.
---

Google Voice is the active communications mode for customer SMS and calls. The admin panel opens Google Voice in a new tab and lets staff copy the customer's phone number; it does not scrape the service or claim delivery/call status. Email, internal notifications, and web push remain the free automated channels.

**Why:** Google Voice does not provide an official web API for the automation previously handled by Twilio, and browser automation could violate Google's policies. A paid API provider is not being activated until the project has an approved communications budget.

**How to apply:** Keep customer-facing follow-up actions manual through Google Voice. Never mark an SMS or call as sent/received from a local UI action unless a supported provider API or webhook confirms it. Preserve a provider setting and disabled API flag for a future adapter, but default every environment to manual Google Voice.
---
name: Vapi voice provider
description: Provider selection and safety boundaries for Laura's phone assistant.
---

Use Vapi.ai for Laura's incoming and outgoing AI voice conversations. Do not build the voice assistant on Twilio Gather or ConversationRelay. Twilio may remain the underlying phone-number or SMS transport when Vapi requires it.

**Why:** The user explicitly selected Vapi.ai for Laura's phone assistant.

**How to apply:** Check Replit's integration options and current Vapi documentation before implementation. Keep live calls disabled until provider credentials and webhook authentication are configured, and require separate explicit consent for automated calls and SMS.
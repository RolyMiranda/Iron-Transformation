---
name: Vapi voice provider
description: Provider selection and safety boundaries for Laura's phone assistant.
---

Use Vapi.ai for Laura's incoming and outgoing AI voice conversations. Do not build the voice assistant on Twilio Gather or ConversationRelay. Twilio may remain the underlying phone-number or SMS transport when Vapi requires it.

Vapi's default artifact plan enables recording and transcript generation; an unset field is not a safe-off state. For privacy, explicitly disable recording, logging, SIP capture, and transcript generation. Dynamic inbound selection requires the phone number's server webhook and no directly assigned `assistantId`; handle `assistant-request` at that phone-number webhook, while assistant server events cover tool calls and call status/report events.

**Why:** The user explicitly selected Vapi.ai for Laura's phone assistant.

**How to apply:** Check Replit's integration options and current Vapi documentation before implementation. Keep live calls disabled until provider credentials and webhook authentication are configured. Before routing a live number, confirm the effect on existing inbound calls, disable Vapi artifacts explicitly, and require separate explicit consent for automated calls and SMS.
---
name: Vapi voice provider
description: Provider selection and safety boundaries for Laura's phone assistant.
---

Use Vapi.ai for Laura's incoming and outgoing AI voice conversations. Do not build the voice assistant on Twilio Gather or ConversationRelay. Twilio may remain the underlying phone-number or SMS transport when Vapi requires it.

For each call, the admin should show call direction, start/end and duration, summary/outcome, full text transcript, and linked quote/appointment. Do not retain audio recordings unless the user explicitly asks for them. Vapi's default artifact plan enables both recording and transcript generation, so configure them explicitly: recording off, transcript generation on; disable call logging and SIP capture unless needed.

Dynamic inbound selection requires the phone number's server webhook and no directly assigned `assistantId`; handle `assistant-request` at that phone-number webhook, while assistant server events cover tool calls and call status/report events.

**Why:** The user explicitly selected Vapi.ai for Laura's phone assistant.

**How to apply:** Check Replit's integration options and current Vapi documentation before implementation. Keep live calls disabled until provider credentials and webhook authentication are configured. Persist the transcript text and derive duration from provider timestamps; do not persist audio. Do not persist provider call events or transcripts until the admin confirms the transcript-only Vapi configuration. Before routing a live number, confirm the effect on existing inbound calls, disable audio/log/packet artifacts while enabling transcript delivery, and require separate explicit consent for automated calls and SMS.
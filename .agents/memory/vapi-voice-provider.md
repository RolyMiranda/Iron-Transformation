---
name: Vapi voice provider
description: Provider selection and safety boundaries for Laura's phone assistant.
---

Use Vapi.ai for Laura's incoming and outgoing AI voice conversations. Do not build the voice assistant on Twilio Gather or ConversationRelay. Twilio may remain the underlying phone-number or SMS transport when Vapi requires it.

For each call, the admin should show call direction, start/end and duration, summary/outcome, full text transcript, and linked quote/appointment. Do not retain audio recordings unless the user explicitly asks for them. Vapi's default artifact plan enables both recording and transcript generation, so configure them explicitly: recording off, transcript generation on; disable call logging and SIP capture unless needed.

Dynamic inbound selection requires the phone number's server webhook and no directly assigned `assistantId`; handle `assistant-request` at that phone-number webhook, while assistant server events cover tool calls and call status/report events.

**Why:** Vapi's artifact retrieval surfaces include audio and packet-capture resources that are not needed for transcript-only call history.

**How to apply:** Check current Vapi documentation before implementation. Recover missed webhooks from the admin-only `GET /call` list filtered by configured assistant and phone-number IDs, automatically every five minutes while transcript-only storage is confirmed; retain the manual sync as a fallback. Consume transcript text and metadata only. Never use recording, call-log, artifact-download, or PCAP endpoints for this flow. Keep live calls disabled until provider credentials and webhook authentication are configured. Do not persist call events or transcripts until an admin confirms transcript-only Vapi storage. Before routing a live number, confirm the effect on existing inbound calls and disable audio/log/packet artifacts while enabling transcript delivery. Apply the consent distinctions below.

Keep separate Vapi phone-number IDs for inbound and outbound when changing only the outbound caller ID. Call-event validation and recovery must accept the correct ID for each direction, and outbound requests must use the outbound ID.

**Why:** A shared ID is also used to validate inbound webhooks; replacing it for outbound calls can silently exclude calls arriving on the previous Vapi number.

**How to apply:** When the admin selects a different outbound number, persist it separately and leave the inbound setting unchanged. Verify both IDs are included in call-history synchronization.

For new public quote requests, the user approved one automated Mía follow-up call without a separate voice-call checkbox. Keep the existing explicit voice opt-in for chat-captured leads, the affirmative response for missed-call callbacks, and the separate opt-in for SMS.

**Why:** The user chose to reduce friction on the public quote form while preserving separate permission rules for chat leads, missed calls, and text messages.

**How to apply:** Queue a single quote follow-up five minutes after a new public quote request, subject to office hours and the existing outbound-call controls. Do not record a call opt-in as true when none was given, and do not broaden this rule to SMS or chat-captured leads.

AI translation is authorized for the bounded call summary text only. Preserve the original summary; do not send the transcript, audio, or separate customer contact fields to the AI provider.

**Why:** The user authorized AI use for the short summary, not for the full call record.

**How to apply:** Keep summary translation inputs bounded and isolated from transcripts and contact data, and retain the provider's original summary unchanged.

When creating a quote from a call, prefer linked quote and structured Vapi fields; a local fallback may extract only explicit details from the summary or transcript. Keep inferred values editable and persist them only after admin confirmation. Never send transcripts or contact fields to AI for this prefill.

**Why:** The admin needs less manual re-entry without turning ambiguous call text into unreviewed customer data or expanding external data sharing.

**How to apply:** Leave unknown fields blank, prioritize structured values over text extraction, and show the complete editable quote form before saving.

For the admin callback queue, classify inbound calls with a known phone number and a recorded duration from 0 through 29 seconds as quick-call follow-up candidates. Keep calls without permission, with silence or an ambiguous answer, or with captured project details in the manual workflow. A clear affirmative to the opening transcript-and-callback permission question may create one callback about 30 minutes later when no lead details were captured. Recheck consent before dispatch, honor office hours, cancel on opt-out, never retry, and never let a callback trigger another callback.

**Why:** The user chose a 30-second cutoff for quick-call follow-up and approved one consent-gated callback for otherwise missed calls.

**How to apply:** Use the all-history call list so older qualifying numbers remain available; suppress a manual candidate only while an automatic callback exists. Keep caller identity out of logs and do not enable the external Vapi assistant without its configured target IDs and safeguards.
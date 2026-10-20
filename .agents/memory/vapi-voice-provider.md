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

For public quote requests, place one automated Mía follow-up call about five minutes after submission only when the customer explicitly authorizes automated calls. Without that permission, do not place an automated call; the team follows up during office hours. Keep this authorization separate from manual callback and SMS consent. Missed inbound calls with a known phone and no minimum lead details (customer name plus project type) get one automatic callback 10 seconds after the call ends, even if the caller could not give permission. An explicit refusal or call opt-out blocks it; do not mark unknown consent as true.

**Why:** Public quote follow-up must match the user's selected promise: five minutes only with permission, otherwise team contact during office hours. The separate missed-call callback policy is intentionally different.

**How to apply:** Queue quote-request follow-ups only when the quote records explicit automated-call consent and its consent timestamp; dispatch after five minutes during office hours. For missed calls, use an idempotency key per inbound provider call, recheck for a quote, sufficient details, deletion, and opt-out immediately before dispatch, never retry, and never let an outbound callback trigger another callback. Dispatch through the configured Vapi outbound phone ID (which must be the Twilio line); honor weekday office hours, and do not broaden missed-call consent rules to SMS or chat-captured leads.

AI translation is authorized for the bounded call summary text only. Preserve the original summary; do not send the transcript, audio, or separate customer contact fields to the AI provider.

**Why:** The user authorized AI use for the short summary, not for the full call record.

**How to apply:** Keep summary translation inputs bounded and isolated from transcripts and contact data, and retain the provider's original summary unchanged.

When creating a quote from a call, prefer linked quote and structured Vapi fields; a local fallback may extract only explicit details from the summary or transcript. Keep inferred values editable and persist them only after admin confirmation. Never send transcripts or contact fields to AI for this prefill.

**Why:** The admin needs less manual re-entry without turning ambiguous call text into unreviewed customer data or expanding external data sharing.

**How to apply:** Leave unknown fields blank, prioritize structured values over text extraction, and show the complete editable quote form before saving.

For the admin callback queue, continue classifying inbound calls with a known phone number and a recorded duration from 0 through 29 seconds as quick-call follow-up candidates; automatic callback eligibility is instead based on whether the name and project type are both captured.

**Why:** The 30-second classification helps admins find brief calls, while the user's automatic callback rule targets missing minimum lead information rather than duration alone.

**How to apply:** Use the all-history call list so older qualifying numbers remain available. Keep caller identity out of logs and do not enable the external Vapi assistant without its configured target IDs and safeguards.

Never accept an assistant greeting such as “Mía. How can I…” as the caller's name. Filter assistant self-introductions and question fragments before displaying caller names; leave the transcript unchanged and fall back to the caller's phone or a neutral call label.

**Why:** Vapi analysis can mistakenly place the assistant's opening line in the caller-name field, which then becomes the admin call title.

**How to apply:** Validate names at the shared normalization boundary and cover both the assistant's name plus greeting and plain question fragments in tests.
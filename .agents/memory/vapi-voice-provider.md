---
name: Vapi voice provider
description: Provider selection and safety boundaries for Laura's phone assistant.
---

Use Vapi.ai for Laura's incoming and outgoing AI voice conversations. Do not build the voice assistant on Twilio Gather or ConversationRelay. Twilio may remain the underlying phone-number or SMS transport when Vapi requires it.

For each call, the admin should show call direction, start/end and duration, summary/outcome, full text transcript, and linked quote/appointment. Do not retain audio recordings unless the user explicitly asks for them. Vapi's default artifact plan enables both recording and transcript generation, so configure them explicitly: recording off, transcript generation on; disable call logging and SIP capture unless needed.

Do not keep new calls that contain only Mía's introduction, a greeting/acknowledgment, no answer, or a failed start. Keep calls when the caller contributes useful speech or structured project/contact details, even if they later hang up. Do not remove historical call records as part of this rule.

**Why:** Calls without customer-provided information cannot be acted on; a useful request remains actionable even when the caller ends the call early.

**How to apply:** Filter new Vapi reports by caller messages and meaningful structured lead fields, not by assistant transcript or caller phone alone. Delete only the new empty/in-flight row and avoid creating admin alerts for it.

Dynamic inbound selection requires the phone number's server webhook and no directly assigned `assistantId`; handle `assistant-request` at that phone-number webhook, while assistant server events cover tool calls and call status/report events.

**Why:** Vapi's artifact retrieval surfaces include audio and packet-capture resources that are not needed for transcript-only call history.

**How to apply:** Check current Vapi documentation before implementation. Recover missed webhooks from the admin-only `GET /call` list filtered by configured assistant and phone-number IDs, automatically every five minutes while transcript-only storage is confirmed; retain the manual sync as a fallback. Consume transcript text and metadata only. Never use recording, call-log, artifact-download, or PCAP endpoints for this flow. Keep live calls disabled until provider credentials and webhook authentication are configured. Do not persist call events or transcripts until an admin confirms transcript-only Vapi storage. Before routing a live number, confirm the effect on existing inbound calls and disable audio/log/packet artifacts while enabling transcript delivery. Apply the consent distinctions below.

Keep separate Vapi phone-number IDs for inbound and outbound when changing only the outbound caller ID. Call-event validation and recovery must accept the correct ID for each direction, and outbound requests must use the outbound ID.

**Why:** A shared ID is also used to validate inbound webhooks; replacing it for outbound calls can silently exclude calls arriving on the previous Vapi number.

**How to apply:** When the admin selects a different outbound number, persist it separately and leave the inbound setting unchanged. Verify both IDs are included in call-history synchronization.

Never initiate an outbound Vapi call automatically. Quote submissions, chat leads, and missed inbound calls must not schedule calls. An administrator explicitly starts Mía from the quote detail when they decide to call; retain the phone requirement and do not add a customer-facing checkbox for this admin action. SMS consent remains separate.

**Why:** The user clarified that Mía should call only when the team directs her to, and asked for a manual call button in administration.

**How to apply:** Keep outbound queue processing restricted to explicit admin actions, cancel legacy automatic queue items, and call through the configured Vapi outbound phone ID only after an admin request. The server must require full admin authentication and validate the quote phone and outbound configuration. Never start calls from quote submission, chat, drafts, or missed-call webhooks.

AI translation is authorized for the bounded call summary text only. Preserve the original summary; do not send the transcript, audio, or separate customer contact fields to the AI provider.

**Why:** The user authorized AI use for the short summary, not for the full call record.

**How to apply:** Keep summary translation inputs bounded and isolated from transcripts and contact data, and retain the provider's original summary unchanged.

When creating a quote from a call, prefer linked quote and structured Vapi fields; a local fallback may extract only explicit details from the summary or transcript. Keep inferred values editable and persist them only after admin confirmation. Never send transcripts or contact fields to AI for this prefill.

**Why:** The admin needs less manual re-entry without turning ambiguous call text into unreviewed customer data or expanding external data sharing.

**How to apply:** Leave unknown fields blank, prioritize structured values over text extraction, and show the complete editable quote form before saving.

For the admin callback queue, classify inbound calls with a known phone number and a recorded duration from 0 through 29 seconds as short-call review candidates. This is a manual review filter, not automatic callback eligibility.

**Why:** Mía only makes outbound calls after an administrator explicitly initiates one.

**How to apply:** Keep the short-call filter available for staff review, and keep caller identity out of logs. Never turn a filter, consent signal, missed-call webhook, or queue item into an automatic call.

Never accept an assistant greeting such as “Mía. How can I…” as the caller's name. Filter assistant self-introductions and question fragments before displaying caller names; leave the transcript unchanged and fall back to the caller's phone or a neutral call label.

**Why:** Vapi analysis can mistakenly place the assistant's opening line in the caller-name field, which then becomes the admin call title.

**How to apply:** Validate names at the shared normalization boundary and cover both the assistant's name plus greeting and plain question fragments in tests.
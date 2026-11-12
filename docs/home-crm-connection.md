# Home quote form and CRM connection

## What works now

The public Home uses the generated `useCreateQuote` client to submit to `POST /api/quotes`. The API stores the quote in Iron Transformation and sends its existing sales notification to `sales@irontransformation.com`; the request is also available in the administrative quote inbox. This is the primary path and does not depend on the visitor having an email application.

The form also has **Prepare an email / Prepara un correo**. It opens a draft addressed to `sales@irontransformation.com` with the values the visitor entered. The visitor must press **Send** in their email application; opening the draft is not presented as a delivered quote.

## Connect an external CRM

There is no external CRM connector configured by this Home change. Keep the browser form pointed at the app's own quote API; do not put CRM credentials or private webhook URLs in React, `index.html`, or other public files.

1. Create an HTTPS webhook or API integration on the CRM side and store its credentials in Replit Secrets.
2. Add the CRM call in the API server, after the quote has been persisted in `artifacts/api-server/src/routes/quotes.ts`. Keep the app's database record and sales notification as the source of truth.
3. Send the saved quote's stable ID as an idempotency key so retries cannot create duplicate CRM records. Map only the fields the CRM needs: customer name, phone/email, city, project type, project notes, contact preference, source, and the consent flags.
4. Handle CRM timeouts and non-2xx responses on the server. Do not report a failed CRM delivery as if the quote itself was lost; retain it in Iron Transformation and retry the CRM sync safely.
5. Test with a clearly identified internal test quote. Verify the quote appears in `/admin` and only one matching record appears in the CRM before enabling the integration for public traffic.

The Home form continues to submit through `useCreateQuote`; connecting a CRM should not require changing the public form into a direct browser-to-CRM request.

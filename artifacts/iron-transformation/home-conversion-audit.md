# Iron Transformation Home — Conversion & Crowd Audit

## Executive read

The page has strong raw material and a coherent editorial language, but the conversion story is diluted by **too many high-contrast interruptions before the visitor reaches the core gate/service decision**. The current implementation behaves like a full studio journal, campaign page, recruitment page, shop preview, portfolio, and lead form at once.

The visitor should understand this sequence in the first screenful:

1. **Iron Transformation specializes in custom gates for Florida homes.**
2. **The work is real, engineered, and hand-finished.**
3. **Choose gates, railings, doors, fencing, or stairs.**
4. **Request one free site visit / quote.**

Keep all existing sections and functionality, but reorder and visually tier them around that sequence.

## Highest-impact structural changes

### 1. Make the first viewport a clear “gate specialist” hero

Current state (`Home.tsx:411–601`):

- The left column contains an eyebrow, a second “The studio specialty” badge, H1, paragraph, a full quote form, a three-step strip, an optional testimonial, and an optional project proof thumbnail.
- The right column is the hero image.
- The form is the dominant visual object, while the gate specialty is split across two small labels.

Recommended structure:

- Keep the existing “Custom iron gates / Clearwater, FL” eyebrow and make it the **single** specialty signal. Remove or visually merge the duplicate specialty badge.
- Keep the editorial headline (“An entrance worth remembering”), but put a plain-language gate descriptor immediately beneath it: driveway, pedestrian, garden, and privacy gates for Florida properties.
- Replace the full form in the first viewport with one primary button: **Request a free site visit** → `#quote`.
- Use **View gate work** as the only secondary action. Phone remains a quiet text link, not a competing button.
- Move the complete form below the gate/service decision. Preserve its fields, validation, captcha, mutation, success state, and `#quote` anchor.
- Keep one compact proof row near the hero: “Florida installs / Client rating / Licensed & insured” (use actual available values where present). Do not show both a testimonial, proof thumbnail, and multiple trust rows in the same hero.

The first screen should have one job: establish gate relevance and invite a low-friction next step.

### 2. Move gate systems and service choice directly after the hero

Current state:

- Two announcements appear immediately after the hero (`Home.tsx:603–655`).
- `GateSystemsSection` appears afterward (`Home.tsx:657`).
- The service grid does not appear until after work, design studies, marketing/reels, and shop modules (`Home.tsx:979–987`).

Recommended order:

1. Hero
2. `GateSystemsSection` as the signature-gate proof
3. Services chooser
4. Featured completed gate installation
5. Craft/process proof
6. Quote section

The existing service grid is structurally useful: keep the large Gates tile and the four supporting service tiles. Move it up and label it as **“Choose your project”**. Let Gates remain visually dominant; group railings, doors, fencing, and stairs as supporting paths rather than five equal priorities.

### 3. Establish one proof block instead of scattering trust

Current proof is distributed across:

- Optional hero testimonial and project thumbnail (`Home.tsx:531–573`)
- Gate systems engineering copy
- Approach cards (`Home.tsx:695–714`)
- Work carousel (`Home.tsx:716–724`)
- Design study collage (`Home.tsx:726–776`)
- Recent work grid (`Home.tsx:843–882`)
- Gallery (`Home.tsx:1078`)
- Testimonials (`Home.tsx:1080`)
- Service areas, FAQ, and optional map (`Home.tsx:1082–1112`)

Group the strongest evidence into one early “Why trust the studio” narrative:

- **Completed gate installation**: one large image and location.
- **How it is built**: measured on site → designed → CNC cut / hand-finished → installed.
- **One testimonial** or rating, not every proof format at once.

Keep the full gallery, reels, recent work, map, and additional testimonials lower as depth for visitors who are already interested. The current work carousel is the best early proof candidate because it combines a real project, location, and case link.

### 4. Demote non-buyer announcements

The Labor Day banner (`Home.tsx:603–623`, repeated again as a full section at `659–693`) and hiring panel (`625–655`) are the largest sources of conversion noise:

- Labor Day is duplicated in announcement and full-section form.
- It introduces three more actions: offer, call, and portfolio.
- Hiring is visually orange, large, and directly adjacent to a purchase-intent form, but serves an employee audience.

Recommended treatment while retaining content/functionality:

- Keep Labor Day as one slim, dismissible/quiet promotional strip below the primary service decision, or consolidate the announcement and full section into one module.
- Move hiring to the footer, About/Careers destination, or a low-emphasis “Studio note” near the bottom.
- Keep their links functional, but do not give either module hero-level contrast or placement.

### 5. Reduce CTA competition to a simple system

The page currently presents many conversion actions: hero form submit, hero proof, Labor Day offer/call/portfolio, gate systems link, approach link, work link, design/ornament quote, shop, services, gallery, service-area call/quote, and the paused-shop quote. This makes every action feel equally urgent.

Use this hierarchy:

- **Primary CTA (one visual treatment):** Request a free site visit / quote → `#quote`.
- **Secondary CTA (outlined or text):** View gate work → `/gates` or `/portfolio`.
- **Utility action:** Call the studio, only in header/footer and the service-area block.
- **Context links:** shop, quantity ornament quote, reels, marketing posts, hiring, and map use text links with no amber filled button.

Use one consistent label in English and Spanish. Avoid alternating “Get a quote,” “Start a project,” “Plan your project,” “Request visit,” and “Request quantity quote” as if they are separate primary funnels.

## Recommended page architecture

1. **Header:** one highlighted “Request a site visit” action; phone as utility.
2. **Hero:** gate specialty + one sentence about Florida + primary/secondary actions + one compact trust row.
3. **Signature gate systems:** retain `GateSystemsSection`; make its CTA the secondary gate exploration path.
4. **Choose your project:** move the existing service grid here; Gates is the featured tile, four other services are grouped underneath.
5. **Featured installation:** move the existing `work` carousel here; include location, type, and one case-study link.
6. **Why the work lasts:** condense `approach` into a short four-step proof row or two-column block.
7. **How it works:** retain the existing quote/process explanation, but keep it adjacent to the form.
8. **Quote section:** move the existing full quick-quote form here. Add a short reassurance above it: free on-site visit, no commitment, response expectation.
9. **Secondary depth:** recent work, gallery, reviews, service areas, FAQ, map, reels, studio notes, design study, and ornament orders.
10. **Footer-level content:** shop previews, paused-shop message, and hiring.

This preserves content and functionality while making the purchase path legible.

## What should be visually quieter

- **Quiet:** 10px section labels, numeric indexes, captions, studio notes, reels labels, map, service-area city chips, shop cards, and quantity-order links.
- **Medium emphasis:** approach/process, one testimonial, featured project, and services other than Gates.
- **High emphasis:** hero image/headline, Gates tile, one real completed installation, and the single quote CTA.
- **Reserve saturated amber/orange:** primary quote action, gate specialty accent, and small active indicators only. The current orange Labor Day and hiring blocks spend the strongest color on non-conversion content.
- Reduce the number of full-bleed dark sections in the first half. `GateSystemsSection` can own the dark technical moment; the other proof modules should use the light stone palette or a quieter dark treatment.

## Mobile-specific crowding risks

- The mobile layout renders the full form before the hero image, pushing the visual proof far below the fold. Show headline + CTA + image first; place the form after the service chooser or behind the CTA anchor.
- The form’s two-column fields should become a staged/stacked flow; preserve required fields but do not expose every optional choice at once.
- Avoid stacking Labor Day, hiring, GateSystemsSection, and the service grid before the first meaningful project proof.
- Keep the primary quote action sticky or readily reachable, but do not create a second competing sticky phone/quote control.

## Success criteria for the redesign

- A new visitor can answer “What do they specialize in?” and “What do I click?” without scrolling.
- Gates are the unmistakable lead service; other services remain discoverable without equal visual weight.
- One completed project and one craftsmanship/process proof appear before editorial/shop content.
- The first viewport contains one primary CTA and at most one secondary CTA.
- The quote form remains fully functional and anchored at `#quote`, but no longer dictates hero height.
- Hiring, promotions, shop, reels, and ornament ordering remain accessible but do not interrupt the residential/commercial lead path.
- On mobile, the hero image and primary CTA appear before the long form.

## Scope note

This is a frontend structure/content-hierarchy recommendation only. No source implementation or backend changes were made.
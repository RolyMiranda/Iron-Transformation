---
name: Fixed overlays and route transitions
description: Keep persistent viewport controls independent from animated route wrappers.
---

**Rule:** Route roots should avoid transforms when pages contain non-portaled fixed controls; prefer opacity-only route motion or portal controls and transition indicators to `document.body`.

**Why:** A transformed ancestor becomes the containing block for `position: fixed` descendants, so a bottom action bar can move with the page instead of staying on the viewport.

**How to apply:** Prefer route animations that do not establish a fixed-position containing block. If a route needs transforms, portal fixed controls to `document.body`; if a portal control submits a form, connect its button with the HTML `form` attribute. Verify stacking with consent banners and chat widgets.
---
name: Fixed overlays and route transitions
description: Keep persistent viewport controls independent from animated route wrappers.
---

**Rule:** Fixed mobile action bars and similar viewport controls inside a route with animated transforms must be mounted outside that transformed subtree, for example with a React portal.

**Why:** A transformed ancestor becomes the containing block for `position: fixed` descendants, so a bottom action bar can move with the page instead of staying on the viewport.

**How to apply:** Portal the control to `document.body`; if it submits a form, connect the external submit button to the form with the HTML `form` attribute. Verify it stacks correctly with consent banners and chat widgets.
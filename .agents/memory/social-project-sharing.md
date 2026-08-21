---
name: Social project sharing
description: Sharing project images and copy from the public detail page and admin portfolio.
---

Facebook reads the project's Open Graph metadata from the canonical public URL. For a direct Facebook button on mobile, send the user to Facebook's URL sharer with the `u`, `quote`, and `hashtag` parameters; iOS should navigate to that URL directly rather than open a popup.

**Why:** Meta does not allow arbitrary image uploads or guaranteed post automation from a public webpage; `quote` is the supported best-effort caption mechanism and the linked page supplies its preview image, title, and description.

**How to apply:** Keep project title, description, image, and public URL as one share payload; never invent social copy separately from the persisted project content.

For image-level shares, forward the `share-image` query parameter through both the server-side SEO injection and the client metadata request. Validate it against the project's stored images before replacing `og:image`.

**Why:** Sharing the project URL without applying the selected image makes social crawlers use the project's default/first image instead of the image the visitor opened.

**How to apply:** Treat the canonical project URL plus `share-image` as the crawler URL, while keeping the non-query URL as the page canonical.
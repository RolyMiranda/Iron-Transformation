---
name: Social project sharing
description: Sharing project images and copy from the public detail page and admin portfolio.
---

Facebook can open a URL share dialog and read the project's Open Graph metadata; Instagram does not offer a generic browser URL that pre-fills an image and caption, so use the native Web Share API on supported devices with copy/download fallbacks.

**Why:** Instagram's web share flow cannot be reliably automated without a Meta publishing integration and account permissions.

**How to apply:** Keep project title, description, image, and public URL as one share payload; never invent social copy separately from the persisted project content.
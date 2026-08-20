---
name: Social project sharing
description: Sharing project images and copy from the public detail page and admin portfolio.
---

Facebook can open a URL share dialog and read the project's Open Graph metadata, but its mobile app does not reliably receive a caption or image from that web dialog. On phones, use the native Web Share API with the project title, copy, canonical URL, and image file when supported; retain the Facebook URL dialog only as a fallback.

**Why:** Meta's web share flows cannot reliably pre-fill a post in the Facebook or Instagram mobile app without native sharing or a Meta publishing integration and account permissions.

**How to apply:** Keep project title, description, image, and public URL as one share payload; never invent social copy separately from the persisted project content.
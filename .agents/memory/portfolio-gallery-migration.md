---
name: Portfolio gallery migration
description: Durable rule for introducing an independent portfolio gallery alongside legacy before/after images.
---

The legacy before/after fields must remain untouched when introducing the independent main gallery. Existing finished images may seed the new gallery only during the one-time migration; while an older response is still unbackfilled, read-only cover/gallery compatibility may use after images (then before images), but repeatable startup migrations must never repopulate an intentionally empty gallery.

**Why:** Administrators need to be able to leave the main gallery empty or curate it independently without a later server restart silently restoring legacy images.

**How to apply:** Use a nullable first-write migration marker (NULL before initialization, [] afterward) or an equivalent one-time guard. Select the main gallery first everywhere; use the legacy fallback only for display/SEO compatibility and never write it back during normal rendering or editing.
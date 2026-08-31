---
name: Panel API routing
description: The standalone admin artifact and shared API use different proxy paths.
---

The standalone admin panel must call the shared API at the host-root `/api` path, not by prefixing its own artifact mount such as `/iron-admin-panel/api`.

**Why:** The artifact preview fallback serves HTML for the prefixed path, which looks like a successful HTTP response but breaks JSON API calls and hides the real authentication result.

**How to apply:** Build API URLs from the current origin plus `/api`, while keeping the panel's `BASE_PATH` only for frontend assets and routes. Include credentials so the root-scoped `admin_session` cookie is shared.
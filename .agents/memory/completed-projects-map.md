---
name: Completed projects map
description: Architecture and publishing boundary for installation maps.
---

The installation map reuses portfolio projects as its source of truth. A project is publicly mappable only when it is marked completed, explicitly published, has valid coordinates, and the global map setting is enabled. Google Maps is an optional rendering layer; without a browser key, the site uses a branded fallback map with links to Google Maps.

**Why:** Google Maps does not provide a supported way to create arbitrary public business locations for every residential installation. Keeping the site map authoritative avoids misrepresenting installations as Google Business Profile listings while still giving visitors directions.

**How to apply:** Keep public map data separate from private/full addresses, use neighborhood or city-level labels when appropriate, and treat an external Google Maps URL as an outbound reference rather than a publication API.
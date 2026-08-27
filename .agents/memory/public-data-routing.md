---
name: Public data routing in path-based artifacts
description: Clean JSON and sitemap routes must be claimed by the API artifact instead of the web artifact.
---

When a path-based web artifact serves `/`, clean public data aliases such as `/data/...` and `/sitemap.xml` must also be listed in the API service's claimed paths. Otherwise the web service returns the SPA HTML for those requests, and JSON consumers fail with type errors. Client-side public portfolio rewriting must only match public project slugs; authenticated single-segment endpoints such as `/api/portfolio/admin` must remain on `/api`.

**Why:** The root web service is a catch-all; an API route can work on its internal port while the public preview/domain still sends the same path to the frontend. A broad single-segment rewrite can also turn an authenticated admin request into a nonexistent public alias, producing a misleading empty admin screen.

**How to apply:** Add every clean API path to the validated API artifact routing configuration, keep JSON feeds `noindex`, and test through the public routed port rather than only the service port.
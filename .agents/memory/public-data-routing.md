---
name: Public data routing in path-based artifacts
description: Clean JSON and sitemap routes must be claimed by the API artifact instead of the web artifact.
---

When a path-based web artifact serves `/`, clean public data aliases such as `/data/...` and `/sitemap.xml` must also be listed in the API service's claimed paths. Otherwise the web service returns the SPA HTML for those requests, and JSON consumers fail with type errors.

**Why:** The root web service is a catch-all; an API route can work on its internal port while the public preview/domain still sends the same path to the frontend.

**How to apply:** Add every clean API path to the validated API artifact routing configuration, keep JSON feeds `noindex`, and test through the public routed port rather than only the service port.
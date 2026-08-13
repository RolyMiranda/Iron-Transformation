---
name: Publishing upload size
description: Deployment publishing can fail during layer upload when generated archives remain in the repository context.
---

Generated project ZIPs are workspace deliverables, not runtime dependencies. They must stay available locally when needed, but should be ignored by Git and excluded from the Replit publish context.

**Why:** a failed build can still complete compilation and then fail with HTTP 413 `Payload Too Large` while pushing the Repl layer; the application code is not necessarily the cause.

**How to apply:** when publishing fails after build completion, inspect the deployment build tail for 413/blob upload errors, check large tracked files, exclude archives and local artifacts, then rerun the exact production builds before publishing again. Never exclude `dist` from the publish context when artifact builds generate the files that `artifact.toml` serves or runs.
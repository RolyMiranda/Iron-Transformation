---
name: AI search fallback
description: Reliability rule for public AI-assisted search experiences.
---

Public search must render its local, deterministic matches immediately and treat AI as an enhancement for intent matching, ordering, and synonyms. A slow, unavailable, or cancelled provider request must never replace the visible results with an indefinite loading state.

**Why:** Provider latency and preview navigation can outlive a browser request even when the API is healthy. Blocking the result grid made valid searches appear empty or stuck.

**How to apply:** Keep the local matcher broad enough for common multilingual synonyms, show it while AI runs, validate AI IDs against the public candidate set, and use the AI response only to reorder or add trusted candidates.
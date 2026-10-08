---
name: Temporary PyMuPDF cleanup
description: Remove all environment changes after a one-off PDF inspection.
---

After a temporary PyMuPDF inspection, remove both the Python package and any Nix system dependencies it added.

**Why:** Removing the Python package alone left auto-added Nix dependencies in `.replit`, creating unrelated project changes.

**How to apply:** Use the package-management uninstall tools for both layers, then verify `.replit`, `pyproject.toml`, and `uv.lock` are clean.

---
name: Breakpoints del header público
description: Regla responsive para proteger la navegación pública y sus CTAs de compresión o saltos de línea.
---

La navegación pública completa debe activarse solo en un ancho donde quepan el logo, todos los enlaces, idioma, búsqueda, carrito, teléfono y cotización sin comprimir etiquetas. En anchos intermedios debe usarse el header compacto con menú.

**Why:** El header completo puede parecer funcional al usar un breakpoint demasiado temprano, pero “About us”, “Help & FAQ” y los CTAs se parten o se pisan antes de que el contenido principal falle visualmente.

**How to apply:** Si se modifica el contenido o el espaciado del header, verificar como mínimo 1280px y 1536px. El modo compacto debe aparecer antes de cualquier salto de línea y la navegación completa debe conservar `whitespace-nowrap` en enlaces y acciones.
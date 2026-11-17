---
name: Espacio de la barra admin
description: Mantiene centrado el contenido cuando las páginas internas también usan la clase de tema admin-shell.
---

El espacio reservado para la barra lateral pertenece solo al `<main>` directo de `AdminLayout`. No aplicar el gutter con un selector genérico como `.admin-shell > main`: algunas páginas usan `admin-shell` en su raíz para heredar tema y también contienen su propio `<main>`, que terminaría desplazado.

**Why:** La clase `admin-shell` sirve tanto para el shell de navegación como para el tema de páginas internas; acoplar el offset a esa clase hace que las reglas de layout se filtren a los contenidos anidados.

**How to apply:** Marca el contenedor externo de contenido con una clase específica y reserva ahí el ancho de la barra. Deja los `<main>` de las páginas internas centrarse dentro del espacio disponible.

La visibilidad de la navegación de escritorio pertenece al contenedor de la barra lateral; el contenido interior no debe aplicar otro breakpoint independiente.

**Why:** Mezclar una barra visible desde 900 px con enlaces ocultos hasta 1024 px deja tabletas sin enlaces de navegación y sin botón móvil.

**How to apply:** Mantener sincronizados el umbral del contenedor, el botón móvil y el gutter. Comprobar también anchos intermedios, no solo teléfono y escritorio amplio.
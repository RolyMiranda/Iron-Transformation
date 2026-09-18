---
name: Paquetes numerados de portones
description: Cada ZIP de referencia contiene únicamente los assets del portón numerado que indica su nombre.
---

Los assets de catálogo deben mantenerse agrupados por número de portón: el ZIP de Portón 1 solo alimenta Portón 1, el de Portón 2 solo Portón 2 y así sucesivamente. No fusionar imágenes de otro número aunque una ficha histórica quede inactiva o se reutilice.

**Why:** La numeración de los ZIP es la referencia operativa del usuario; mezclar Portón 6 dentro de Portón 5 hace imposible comprobar si la IA está leyendo la lámina correcta.

**How to apply:** Al importar o migrar assets, conservar nombres públicos `porton-N-*`, asignarlos al registro correspondiente y revisar que `detailImageUrls` no contenga otro número.
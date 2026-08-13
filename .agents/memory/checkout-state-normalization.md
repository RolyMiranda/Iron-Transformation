---
name: Checkout state normalization
description: Regla para validar estados introducidos por clientes en checkout y envíos.
---

Los clientes pueden escribir un nombre completo como “Florida” aunque los proveedores de pago y envío normalmente exijan `FL`. La frontera del API debe aceptar ambos formatos y convertir nombres conocidos a códigos USPS antes de construir direcciones externas.

**Why:** Rechazar el nombre completo en la validación produce un error críptico de “exactamente 2 caracteres” y bloquea el checkout aunque la dirección sea válida.

**How to apply:** Normalizar en el cliente para una mejor experiencia, pero repetir la normalización y validación en las rutas de pagos y tarifas para no depender del navegador.
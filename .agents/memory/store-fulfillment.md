---
name: Store fulfillment
description: Decision boundary for Shop shipping, carriers, tracking, and future label automation.
---

La tienda usa un flujo de fulfillment manual como primera etapa: el equipo registra transportista, paquete, peso, dimensiones, estado y tracking después de recibir el pedido.

**Why:** todavía no se ha elegido un proveedor externo para cotizar tarifas, comprar etiquetas y recibir eventos automáticos de tracking; inventar una integración dejaría costos y estados poco confiables.

**How to apply:** conservar USPS, UPS, FedEx, DHL eCommerce y otros transportistas como opciones manuales. Solo automatizar tarifas/etiquetas/webhooks después de seleccionar y autorizar un proveedor concreto.
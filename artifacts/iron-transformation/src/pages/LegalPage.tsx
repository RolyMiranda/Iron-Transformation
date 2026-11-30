import { Accessibility, ArrowRight, Cookie, FileText, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";

type LegalSlug = "privacy" | "terms" | "shipping" | "returns" | "cookies" | "accessibility";

type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

type LegalDocument = {
  label: string;
  title: string;
  description: string;
  updated: string;
  updatedIso: string;
  sections: LegalSection[];
  icon: typeof ShieldCheck;
};

type LegalDocuments = Record<LegalSlug, LegalDocument>;

// Spanish legal copy can be added incrementally without making an untranslated
// page crash. Until a Spanish document exists, the English document is used as
// the content fallback while the surrounding navigation remains localized.
const DOCUMENTS: Partial<Record<"en" | "es", LegalDocuments>> & { en: LegalDocuments } = {
  en: {
    privacy: {
      label: "Legal & privacy",
      title: "Privacy Policy",
      description: "How Iron Transformation collects, uses, protects, and shares information when you visit our website, request a quote, or place a store order.",
      updated: "September 28, 2026",
      updatedIso: "2026-09-28",
      icon: ShieldCheck,
      sections: [
        {
          title: "Our commitment",
          paragraphs: [
            "Iron Transformation respects your privacy. This policy explains how Iron Transformation collects and uses personal information for our custom ironwork services, online store, customer support, and website operations.",
            "This policy applies to information submitted through this website, including quote requests, account registration, checkout, order tracking, review requests, contact forms, and conversations with Mía, our virtual assistant.",
          ],
        },
        {
          title: "Information we collect",
          bullets: [
            "Contact and project details such as your name, email address, phone number, property address, project description, measurements, photos, and communication preferences.",
            "Store and order details such as delivery address, order contents, shipping information, and payment status. Iron Transformation does not store payment card details.",
            "Account information, including login credentials and activity needed to secure your account.",
            "Technical information such as browser, device, approximate location, pages visited, and consent choices. Optional analytics, including temporary masked replays of public-page navigation, run only with your updated consent. Account, order, quote, search, upload, appointment, review, token-link, checkout, and chat pages are excluded.",
          ],
        },
        {
          title: "How we use information",
          bullets: [
            "Respond to quote requests, schedule site visits, design and deliver projects, and provide customer support.",
            "Process store orders, payments, delivery coordination, returns, and order tracking.",
            "Respond to inquiries, coordinate appointments, share review links manually, and send marketing messages only where permitted.",
            "Protect the website, prevent fraud and abuse, maintain records, improve our services, and comply with legal obligations.",
          ],
        },
        {
          title: "Service providers and sharing",
          paragraphs: [
            "We share information only as needed to operate the business. Service providers may include hosting and storage providers, email providers, delivery carriers, and analytics providers enabled with your consent. These providers may process information only for the services they provide to us.",
            "We do not sell your personal information. We may disclose information when required by law, to protect people or property, or in connection with a business transfer.",
          ],
        },
        {
          title: "Your choices and rights",
          paragraphs: [
            "You may ask us to access, correct, or delete personal information we hold about you, subject to legal and operational requirements. You can opt out of marketing email using its unsubscribe link. You can change optional cookie preferences from the footer at any time.",
            "To make a privacy request, email sales@irontransformation.com. We may need to verify your identity before completing a request.",
          ],
        },
        {
          title: "Retention and security",
          paragraphs: [
            "We retain information for as long as needed to provide services, complete transactions, resolve disputes, maintain business and tax records, and meet legal requirements. We use reasonable administrative, technical, and organizational safeguards, but no online system can be guaranteed completely secure.",
          ],
        },
        {
          title: "Contact",
          paragraphs: [
            `Iron Transformation · Clearwater, Florida · ${SERVICE_AREA_SUMMARY_EN} · sales@irontransformation.com · +1 813 797 2316`,
            "We may update this policy as our services or legal obligations change. The date above shows when it was last revised.",
          ],
        },
      ],
    },
    terms: {
      label: "Legal & policies",
      title: "Terms & Conditions",
      description: "The terms that apply to use of the Iron Transformation website, custom ironwork projects, quotes, store purchases, and customer communications.",
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
      icon: FileText,
      sections: [
        {
          title: "Agreement",
          paragraphs: [
            "These Terms & Conditions govern your use of the Iron Transformation website and your requests for services or products. By using the website, submitting a request, or placing an order, you agree to these terms and any written project or order agreement that applies.",
            `Iron Transformation is a Clearwater, Florida custom ironwork studio. ${SERVICE_AREA_SUMMARY_EN}`,
          ],
        },
        {
          title: "Custom projects and quotes",
          bullets: [
            "A quote request is not an accepted order or a promise that a project will be available at a particular price or date.",
            "Large or custom projects are handled through a separate consultation and written quote. They are not required to pay a store deposit through checkout.",
            "Measurements, materials, finishes, permits, installation, timing, warranty, payment schedule, and change orders are confirmed in the written project agreement.",
            "Design concepts, drawings, measurements, and proposals remain Iron Transformation property unless the applicable written agreement states otherwise.",
          ],
        },
        {
          title: "Store orders and payment",
          paragraphs: [
            "Products shown in the store are separate from custom fabrication services. Prices, taxes, availability, delivery terms, and payment requirements are shown at checkout or confirmed by our team.",
            "Online card payment is currently unavailable for shipped store orders. Contact us to arrange an order; any order is subject to availability and is accepted when Iron Transformation confirms it.",
          ],
        },
        {
          title: "Customer responsibilities",
          bullets: [
            "Provide accurate contact, property, delivery, and access information.",
            "Obtain permissions or approvals that are your responsibility and provide safe access for measurements or installation.",
            "Do not misuse the website, attempt unauthorized access, upload unlawful material, or interfere with its operation.",
            "Review designs, dimensions, finishes, and order details before approving a project or completing checkout.",
          ],
        },
        {
          title: "Intellectual property",
          paragraphs: [
            "The Iron Transformation name, logo, website content, photographs, designs, copy, and software are owned by or licensed to Iron Transformation. You may view and use the website for personal or legitimate business purposes, but you may not copy, redistribute, modify, or commercially exploit our content without written permission.",
          ],
        },
        {
          title: "Disclaimers and limits",
          paragraphs: [
            "The website is provided for general information and may contain errors or temporary interruptions. Project and product warranties, if any, are limited to the written terms provided for that project or order. To the maximum extent permitted by law, Iron Transformation is not liable for indirect, incidental, or consequential losses arising from use of the website.",
            "Nothing in these terms limits rights that cannot legally be waived. Florida law governs these terms, without regard to conflict-of-law rules.",
          ],
        },
        {
          title: "Contact",
          paragraphs: [
            "Questions about these terms can be sent to sales@irontransformation.com or +1 813 797 2316. We may update these terms by posting a revised version with a new effective date.",
          ],
        },
      ],
    },
    shipping: {
      label: "Store information",
      title: "Shipping & Delivery",
      description: "Shipping, delivery coordination, tracking, and installation information for Iron Transformation store orders and custom projects in Florida.",
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
      icon: Truck,
      sections: [
        {
          title: "Two types of work",
          paragraphs: [
            "Iron Transformation serves two different order paths. Standard products purchased through the online store are shipped or delivered according to the order confirmation. Large custom ironwork projects are quoted separately after a site visit and follow the delivery and installation schedule in the written project agreement.",
          ],
        },
        {
          title: "Store order delivery",
          bullets: [
            "Our team coordinates fulfillment manually and confirms the available carrier, delivery method, shipping charge, and estimated timing after order details are reviewed.",
            "Shipping costs and delivery estimates depend on product size, weight, destination, access, carrier availability, and whether delivery or installation is requested. An estimate is not a guaranteed delivery date.",
            "Orders are normally processed after payment is confirmed. We will contact you if an item is delayed, unavailable, or requires additional delivery coordination.",
            "Tracking information is added to the order when a carrier and tracking number are assigned. You can use the Track an Order page or the link provided by our team.",
          ],
        },
        {
          title: "Address and delivery access",
          paragraphs: [
            "You are responsible for providing an accurate address, phone number, email address, and delivery instructions. Tell us about gates, stairs, restricted access, parking limitations, or other conditions that may affect delivery. Additional charges may apply when a carrier makes a special attempt because information was incomplete or access was unavailable.",
          ],
        },
        {
          title: "Damage, delay, or loss",
          paragraphs: [
            "Inspect packages as soon as they arrive. Photograph visible damage and the packaging, keep the shipment, and contact us at sales@irontransformation.com within 48 hours so we can coordinate a carrier claim or replacement review. Carrier delays, weather, address issues, and events outside our reasonable control may change an estimate.",
          ],
        },
        {
          title: "Custom project delivery and installation",
          paragraphs: [
            "Custom gates, doors, fences, railings, and architectural metalwork are delivered and installed according to the project agreement. Installation dates depend on approved design, materials, fabrication, permits, site readiness, weather, and crew availability. The team will coordinate the next step with you rather than treating a store checkout as a custom-project schedule.",
          ],
        },
        {
          title: "Questions",
          paragraphs: [
            "For delivery help, include your order number and contact details when emailing sales@irontransformation.com. You can also call +1 813 797 2316 during business hours.",
          ],
        },
      ],
    },
    returns: {
      label: "Store information",
      title: "Returns & Refunds",
      description: "Our returns, exchanges, refunds, damaged shipment, and custom-project cancellation guidelines for Iron Transformation customers.",
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
      icon: RotateCcw,
      sections: [
        {
          title: "Start with our team",
          paragraphs: [
            "Contact sales@irontransformation.com before sending anything back. Include your order number, the item involved, a description of the issue, and photographs when relevant. We will confirm whether the request qualifies and provide return instructions.",
          ],
        },
        {
          title: "Standard store products",
          bullets: [
            "Unused, uninstalled, and undamaged standard store products may be requested for return within 30 calendar days of delivery.",
            "Items must be returned in their original condition and protective packaging. Return shipping is the customer’s responsibility unless the item arrived damaged, defective, or incorrect.",
            "Approved refunds are issued to the original payment method after the item is received and inspected. Original shipping charges are generally non-refundable.",
            "A replacement or exchange may be offered when inventory allows.",
          ],
        },
        {
          title: "Custom and made-to-order work",
          paragraphs: [
            "Custom-fabricated products, made-to-measure pieces, installed work, personalized finishes, and materials ordered specifically for a project generally cannot be returned. Cancellation, deposit, change-order, warranty, and remedy terms are controlled by the written project agreement.",
            "If a custom item arrives with a verified fabrication defect or does not match the approved written specifications, contact us promptly so we can inspect the issue and determine the appropriate correction under the project agreement.",
          ],
        },
        {
          title: "Damage or incorrect item",
          paragraphs: [
            "Report visible shipping damage or an incorrect item within 48 hours of delivery with photographs of the product, packaging, and shipping label. Do not install or alter a damaged item before we review it. We will coordinate the next step, which may include a carrier claim, replacement, repair, or refund.",
          ],
        },
        {
          title: "Non-returnable situations",
          bullets: [
            "Installed, used, modified, painted, cut, or damaged items not caused by shipping.",
            "Custom or made-to-order items except where a written agreement or applicable law provides another remedy.",
            "Returns sent without prior approval or after the applicable return period.",
          ],
        },
        {
          title: "Questions",
          paragraphs: [
            "We want to resolve issues fairly and quickly. Email sales@irontransformation.com or call +1 813 797 2316 with your order number.",
          ],
        },
      ],
    },
    cookies: {
      label: "Legal & privacy",
      title: "Cookie Policy",
      description: "Learn how Iron Transformation uses essential cookies and optional analytics technologies, and how to change your preferences.",
      updated: "September 28, 2026",
      updatedIso: "2026-09-28",
      icon: Cookie,
      sections: [
        {
          title: "What cookies do",
          paragraphs: [
            "Cookies and similar technologies are small files or browser storage used to remember preferences, keep a session secure, support the shopping cart, and understand how a website is used.",
          ],
        },
        {
          title: "Essential technologies",
          paragraphs: [
            "Essential storage is needed for core functions such as account sessions, security, cookie-consent choices, cart contents, and checkout flow. These technologies cannot be turned off through the optional analytics control because the site may not work correctly without them.",
          ],
        },
        {
          title: "Optional analytics",
          paragraphs: [
            "If you accept the updated optional analytics consent, we may collect page views, navigation events, and general device information. We may also temporarily replay the layout and interactions on public pages to understand usability. Form values are masked and submitted summaries are blocked. Account, order, upload, review, appointment, quote, search, checkout, admin, and chat pages are excluded. Recordings stay in temporary server memory only while a visit is active and are discarded after 45 seconds without activity. We do not record your screen, camera, or audio. Optional analytics are not required to request a quote, browse the store, or contact us.",
          ],
        },
        {
          title: "Your choices",
          bullets: [
            "Choose “Only necessary” or “Accept all” in the cookie notice.",
            "Use “Cookie preferences” in the footer to change your choice later.",
            "Use your browser settings to block or delete cookies. Blocking essential storage may affect the cart, account, or checkout.",
          ],
        },
        {
          title: "Third-party services",
          paragraphs: [
            "Payment, communication, hosting, and embedded services may use their own technologies when you use those features. For more information about personal information and service providers, read our Privacy Policy.",
          ],
        },
        {
          title: "Contact",
          paragraphs: [
            "Questions about cookies or privacy can be sent to sales@irontransformation.com. This policy may be updated when our website or analytics configuration changes.",
          ],
        },
      ],
    },
    accessibility: {
      label: "Our commitment",
      title: "Accessibility Statement",
      description: "Iron Transformation is committed to making our website and customer experience accessible and usable for as many people as possible.",
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
      icon: Accessibility,
      sections: [
        {
          title: "Our goal",
          paragraphs: [
            "Iron Transformation is committed to improving the accessibility and usability of our website for people with disabilities. We work toward a clear, keyboard-friendly, readable experience across current browsers and devices.",
          ],
        },
        {
          title: "How we work",
          bullets: [
            "Use meaningful headings, labels, link text, and alternative text for important images.",
            "Support keyboard navigation, visible focus states, readable contrast, and reduced-motion preferences where practical.",
            "Review new content and customer journeys, including quote requests, shopping, checkout, and order tracking.",
            "Provide an alternate way to get help when a website feature is difficult to use.",
          ],
        },
        {
          title: "Need assistance?",
          paragraphs: [
            "If you have difficulty using any part of the website, contact sales@irontransformation.com or +1 813 797 2316. Tell us the page, the task you were trying to complete, and the best way to reach you. We will work with you to provide the information or assistance you need.",
          ],
        },
        {
          title: "Ongoing improvement",
          paragraphs: [
            "Accessibility is an ongoing effort. Some third-party content or older materials may not yet be fully accessible, and we welcome specific feedback so we can prioritize improvements.",
          ],
        },
      ],
    },
  },
  es: {
    privacy: {
      label: "Legal y privacidad", title: "Política de privacidad",
      description: "Cómo Iron Transformation recopila, usa, protege y comparte información cuando visitas el sitio, solicitas una cotización o compras en la tienda.",
      updated: "28 de septiembre de 2026", updatedIso: "2026-09-28", icon: ShieldCheck,
      sections: [
        { title: "Nuestro compromiso", paragraphs: ["Iron Transformation respeta tu privacidad. Esta política explica cómo recopilamos y usamos información personal para nuestros servicios de herrería, tienda, atención al cliente y funcionamiento del sitio.", "Se aplica a la información enviada mediante solicitudes de cotización, cuentas, pagos, seguimiento de pedidos, reseñas, formularios de contacto y conversaciones con Mía, nuestra asistente virtual."] },
         { title: "Información que recopilamos", bullets: ["Datos de contacto y del proyecto, como nombre, correo, teléfono, dirección, descripción, medidas, fotografías y preferencias de comunicación.", "Datos de la tienda y del pedido, como dirección de entrega, contenido, envío y estado del pago. Iron Transformation no almacena datos de tarjetas.", "Información de cuenta y actividad necesaria para protegerla.", "Datos técnicos, como navegador, dispositivo, ubicación aproximada, páginas visitadas y elecciones de consentimiento. La analítica opcional puede incluir reproducciones temporales y protegidas de la navegación en páginas públicas, solo con tu consentimiento actualizado. Se excluyen páginas de cuentas, pedidos, cotizaciones, búsquedas, cargas, citas, reseñas, enlaces con token, pago y chat."] },
        { title: "Cómo usamos la información", bullets: ["Responder solicitudes, programar visitas, diseñar y entregar proyectos y brindar atención.", "Procesar pedidos, pagos, entregas, devoluciones y seguimiento.", "Responder consultas, coordinar citas y enviar comunicaciones permitidas.", "Proteger el sitio, prevenir fraude, mejorar servicios, conservar registros y cumplir obligaciones legales."] },
         { title: "Proveedores y divulgación", paragraphs: ["Compartimos información solo cuando es necesario para operar: alojamiento, almacenamiento, correo, transportistas y analítica autorizada. Estos proveedores solo pueden procesarla para los servicios que nos prestan.", "No vendemos información personal. Podemos divulgarla cuando la ley lo exija, para proteger a personas o bienes o durante una transferencia empresarial."] },
        { title: "Tus opciones y derechos", paragraphs: ["Puedes solicitar acceso, corrección o eliminación de tus datos, sujeto a requisitos legales y operativos. Puedes cancelar correos de marketing y cambiar tus preferencias de cookies desde el pie de página.", "Para solicitarlo, escribe a sales@irontransformation.com. Podremos verificar tu identidad antes de atender la solicitud."] },
        { title: "Conservación y seguridad", paragraphs: ["Conservamos la información el tiempo necesario para prestar servicios, completar transacciones, resolver disputas, mantener registros fiscales y cumplir la ley. Aplicamos medidas razonables, aunque ningún sistema en línea es completamente seguro."] },
        { title: "Contacto", paragraphs: [`Iron Transformation · Clearwater, Florida · ${SERVICE_AREA_SUMMARY_ES} · sales@irontransformation.com · +1 813 797 2316`, "Podemos actualizar esta política cuando cambien nuestros servicios u obligaciones. La fecha indica su última revisión."] },
      ],
    },
    terms: {
      label: "Legal y políticas", title: "Términos y condiciones", description: "Términos aplicables al sitio, proyectos de herrería, cotizaciones, compras y comunicaciones con Iron Transformation.", updated: "5 de agosto de 2026", updatedIso: "2026-08-05", icon: FileText,
      sections: [
        { title: "Acuerdo", paragraphs: ["Estos términos rigen el uso del sitio y las solicitudes de servicios o productos. Al usarlo, enviar una solicitud o hacer un pedido, aceptas estos términos y cualquier acuerdo escrito aplicable.", `Iron Transformation es un taller de herrería personalizada en Clearwater, Florida. ${SERVICE_AREA_SUMMARY_ES}`] },
        { title: "Proyectos personalizados y cotizaciones", bullets: ["Una solicitud no es un pedido aceptado ni garantiza precio o fecha.", "Los proyectos grandes se gestionan mediante consulta y cotización escrita.", "Medidas, materiales, acabados, permisos, instalación, tiempos, garantía, pagos y cambios se confirman por escrito.", "Los conceptos, planos y propuestas siguen siendo propiedad de Iron Transformation salvo acuerdo contrario."] },
         { title: "Pedidos y pagos de la tienda", paragraphs: ["Los productos de la tienda son independientes de la fabricación personalizada. Precios, impuestos, disponibilidad y entrega los confirma nuestro equipo.", "El pago en línea con tarjeta no está disponible actualmente para pedidos con envío. Contáctanos para coordinar tu pedido; está sujeto a disponibilidad y se acepta cuando Iron Transformation lo confirma."] },
        { title: "Responsabilidades del cliente", bullets: ["Proporcionar datos exactos de contacto, propiedad, entrega y acceso.", "Obtener permisos propios y permitir acceso seguro para medir o instalar.", "No abusar del sitio, acceder sin autorización, subir material ilegal ni interferir con su funcionamiento.", "Revisar diseños, medidas, acabados y datos antes de aprobar o pagar."] },
        { title: "Propiedad intelectual", paragraphs: ["El nombre, logotipo, contenido, fotografías, diseños, textos y software pertenecen a Iron Transformation o se usan bajo licencia. No puedes copiarlos, redistribuirlos ni explotarlos comercialmente sin permiso escrito."] },
        { title: "Exenciones y límites", paragraphs: ["El sitio se ofrece con fines informativos y puede sufrir errores o interrupciones. Las garantías se limitan a los términos escritos del proyecto o pedido. La ley de Florida rige estos términos y nada limita derechos que legalmente no puedan renunciarse."] },
        { title: "Contacto", paragraphs: ["Envía preguntas a sales@irontransformation.com o +1 813 797 2316. Podemos actualizar estos términos publicando una versión revisada con nueva fecha."] },
      ],
    },
    shipping: {
      label: "Información de la tienda", title: "Envíos y entregas", description: "Información sobre envíos, coordinación, seguimiento e instalación para pedidos y proyectos en Florida.", updated: "5 de agosto de 2026", updatedIso: "2026-08-05", icon: Truck,
      sections: [
        { title: "Dos tipos de trabajo", paragraphs: ["Los productos estándar se envían según la confirmación. Los proyectos grandes se cotizan después de una visita y siguen el calendario del acuerdo escrito."] },
        { title: "Entrega de pedidos", bullets: ["Confirmamos manualmente transportista, método, costo y tiempo estimado.", "El costo depende del tamaño, peso, destino, acceso, transportista y si se solicita instalación.", "Procesamos pedidos tras confirmar el pago y avisamos sobre retrasos o faltantes.", "Agregamos seguimiento cuando se asignan transportista y número."] },
        { title: "Dirección y acceso", paragraphs: ["Debes proporcionar dirección, teléfono, correo e instrucciones exactas. Informa sobre portones, escaleras, estacionamiento o restricciones; pueden aplicarse cargos por intentos especiales."] },
        { title: "Daños, retrasos o pérdidas", paragraphs: ["Inspecciona el paquete al llegar, fotografía daños y embalaje, conserva el envío y escribe a sales@irontransformation.com dentro de 48 horas para coordinar el reclamo."] },
        { title: "Entrega e instalación personalizada", paragraphs: ["Portones, puertas, cercas, barandas y metal arquitectónico se entregan e instalan según el acuerdo. Las fechas dependen del diseño, materiales, fabricación, permisos, clima y disponibilidad del equipo."] },
        { title: "Preguntas", paragraphs: ["Para recibir ayuda incluye número de pedido y datos de contacto al escribir a sales@irontransformation.com o llama al +1 813 797 2316."] },
      ],
    },
    returns: {
      label: "Información de la tienda", title: "Devoluciones y reembolsos", description: "Reglas de devoluciones, cambios, reembolsos, envíos dañados y cancelaciones de proyectos.", updated: "5 de agosto de 2026", updatedIso: "2026-08-05", icon: RotateCcw,
      sections: [
        { title: "Comienza con nuestro equipo", paragraphs: ["Escribe a sales@irontransformation.com antes de devolver algo e incluye pedido, artículo, problema y fotografías. Confirmaremos si aplica y enviaremos instrucciones."] },
        { title: "Productos estándar", bullets: ["Los productos sin usar, instalar ni dañar pueden solicitar devolución dentro de 30 días de la entrega.", "Deben regresar en condición y embalaje originales; el cliente paga el envío salvo error, defecto o daño.", "Los reembolsos aprobados vuelven al método original tras inspección; el envío original normalmente no se reembolsa.", "Podemos ofrecer cambio si hay inventario."] },
        { title: "Trabajo personalizado", paragraphs: ["Los productos fabricados a medida, instalados, personalizados o pedidos para un proyecto generalmente no se pueden devolver. El acuerdo escrito controla cancelaciones, depósitos, cambios, garantía y soluciones."] },
        { title: "Daño o artículo incorrecto", paragraphs: ["Reporta daños o artículos incorrectos dentro de 48 horas con fotos. No instales ni alteres el artículo; coordinaremos reclamo, reemplazo, reparación o reembolso."] },
        { title: "Situaciones no retornables", bullets: ["Artículos instalados, usados, modificados, pintados, cortados o dañados por causas ajenas al envío.", "Artículos personalizados salvo que el acuerdo o la ley indique otra solución.", "Devoluciones sin autorización o fuera del plazo."] },
        { title: "Preguntas", paragraphs: ["Escribe a sales@irontransformation.com o llama al +1 813 797 2316 con tu número de pedido."] },
      ],
    },
    cookies: {
      label: "Legal y privacidad", title: "Política de cookies", description: "Conoce cómo Iron Transformation usa cookies necesarias y analítica opcional y cómo cambiar tus preferencias.", updated: "28 de septiembre de 2026", updatedIso: "2026-09-28", icon: Cookie,
      sections: [
        { title: "Qué hacen las cookies", paragraphs: ["Las cookies y tecnologías similares recuerdan preferencias, protegen sesiones, mantienen el carrito y ayudan a entender el uso del sitio."] },
        { title: "Tecnologías necesarias", paragraphs: ["El almacenamiento esencial permite sesiones, seguridad, consentimiento, carrito y pagos. No se puede desactivar mediante el control de analítica opcional."] },
        { title: "Analítica opcional y reproducción de sesiones", paragraphs: ["Si aceptas el consentimiento actualizado de analítica opcional, podemos recopilar páginas vistas, eventos de navegación e información general del dispositivo. También podemos reproducir temporalmente el diseño y las interacciones de páginas públicas para evaluar su uso. Se ocultan los valores de formularios y se bloquean los resúmenes enviados. Se excluyen páginas de cuentas, pedidos, cargas, reseñas, citas, cotizaciones, búsquedas, pago, administración y chat. Las reproducciones solo permanecen en memoria temporal del servidor mientras la visita está activa y se eliminan tras 45 segundos sin actividad. No grabamos pantalla, cámara ni audio. Esta analítica no es necesaria para cotizar, comprar o contactarnos."] },
        { title: "Tus opciones", bullets: ["Elige “Solo necesarias” o “Aceptar todas”.", "Usa “Preferencias de cookies” en el pie de página para cambiar la elección.", "Bloquea o elimina cookies desde el navegador; bloquear el almacenamiento esencial puede afectar carrito, cuenta o pago."] },
        { title: "Servicios de terceros", paragraphs: ["Pagos, comunicaciones, alojamiento y servicios integrados pueden usar sus propias tecnologías. Consulta nuestra Política de privacidad para más información."] },
        { title: "Contacto", paragraphs: ["Envía preguntas sobre cookies o privacidad a sales@irontransformation.com. Actualizaremos esta política cuando cambie el sitio o la analítica."] },
      ],
    },
    accessibility: {
      label: "Nuestro compromiso", title: "Declaración de accesibilidad", description: "Iron Transformation trabaja para que el sitio y la experiencia de atención sean accesibles y fáciles de usar.", updated: "5 de agosto de 2026", updatedIso: "2026-08-05", icon: Accessibility,
      sections: [
        { title: "Nuestro objetivo", paragraphs: ["Trabajamos para mejorar la accesibilidad y facilidad de uso para personas con discapacidades, con una experiencia clara, legible y compatible con teclado."] },
        { title: "Cómo trabajamos", bullets: ["Usamos encabezados, etiquetas, enlaces y textos alternativos significativos.", "Procuramos navegación con teclado, foco visible, contraste legible y respeto por movimiento reducido.", "Revisamos contenido y recorridos como cotizaciones, compras, pagos y seguimiento.", "Ofrecemos una vía alternativa de ayuda cuando una función es difícil de usar."] },
        { title: "¿Necesitas ayuda?", paragraphs: ["Si tienes dificultades, escribe a sales@irontransformation.com o llama al +1 813 797 2316. Indica la página, tarea y mejor forma de contactarte."] },
        { title: "Mejora continua", paragraphs: ["La accesibilidad es un esfuerzo continuo. Algunos contenidos de terceros o antiguos pueden no ser totalmente accesibles; agradecemos comentarios concretos para priorizar mejoras."] },
      ],
    },
  },
};

const PAGE_META: Record<LegalSlug, { path: string; seoTitle: string; seoDescription: string }> = {
  privacy: {
    path: "/privacy-policy",
    seoTitle: "Privacy Policy",
    seoDescription: "Read Iron Transformation’s privacy policy for quote requests, store orders, accounts, cookies, analytics, and customer communications.",
  },
  terms: {
    path: "/terms-and-conditions",
    seoTitle: "Terms & Conditions",
    seoDescription: "Review the terms for using the Iron Transformation website, requesting custom ironwork, placing store orders, and communicating with our team.",
  },
  shipping: {
    path: "/shipping-delivery",
    seoTitle: "Shipping & Delivery",
    seoDescription: "Learn how Iron Transformation coordinates store delivery, tracking, custom project installation, shipping estimates, and damaged shipments.",
  },
  returns: {
    path: "/returns-refunds",
    seoTitle: "Returns & Refunds",
    seoDescription: "Review Iron Transformation’s return, refund, exchange, damaged shipment, and custom-made project guidelines.",
  },
  cookies: {
    path: "/cookie-policy",
    seoTitle: "Cookie Policy",
    seoDescription: "Learn how Iron Transformation uses essential cookies and optional analytics, and how to update your cookie preferences.",
  },
  accessibility: {
    path: "/accessibility",
    seoTitle: "Accessibility Statement",
    seoDescription: "Read Iron Transformation’s accessibility commitment and learn how to request assistance using our website.",
  },
};

export default function LegalPage({ slug }: { slug: LegalSlug }) {
  const { i18n, t } = useTranslation();
  const lang = i18n.language?.startsWith("es") ? "es" : "en";
  const localizedDocuments = DOCUMENTS[lang] ?? DOCUMENTS.en;
  const document = localizedDocuments[slug];
  const meta = PAGE_META[slug];
  const localizedMeta = lang === "es" ? {
    privacy: ["Política de privacidad", "Lee cómo Iron Transformation protege tu información."] ,
    terms: ["Términos y condiciones", "Consulta los términos del sitio, proyectos y compras."],
    shipping: ["Envíos y entregas", "Información sobre envíos, seguimiento e instalación."],
    returns: ["Devoluciones y reembolsos", "Consulta nuestras reglas de devoluciones y reembolsos."],
    cookies: ["Política de cookies", "Conoce cómo usamos las cookies y cambia tus preferencias."],
    accessibility: ["Declaración de accesibilidad", "Nuestro compromiso con una experiencia accesible."],
  }[slug] : null;
  const Icon = document.icon;
  const canonical = `https://irontransformation.com${meta.path}`;

  useSEO({
    title: localizedMeta?.[0] ?? meta.seoTitle,
    description: localizedMeta?.[1] ?? meta.seoDescription,
    canonical,
    seoSlug: slug === "privacy" ? "privacy-policy" : meta.path.replace(/^\//, ""),
  });

  return (
    <article className="min-h-screen bg-background">
      <header className="border-b border-border bg-card pt-36 pb-16 md:pt-44 md:pb-24">
        <div className="container mx-auto max-w-5xl px-6 md:px-12">
          <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.22em] text-primary">
            <Icon className="h-4 w-4" />
            {document.label}
          </div>
          <h1 className="mt-6 max-w-4xl font-display text-5xl font-bold uppercase leading-[0.92] tracking-tighter md:text-7xl">
            {localizedMeta?.[0] ?? document.title}
          </h1>
          <p className="mt-8 max-w-2xl text-lg font-light leading-relaxed text-muted-foreground md:text-xl">
            {document.description}
          </p>
          <p className="mt-8 text-xs uppercase tracking-[0.16em] text-muted-foreground">
             <span className="font-bold">{t("legalUi.lastUpdated")}:</span>{" "}
            <time dateTime={document.updatedIso}>{document.updated}</time>
          </p>
        </div>
      </header>

      <div className="container mx-auto max-w-5xl px-6 py-16 md:px-12 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-20">
          <div className="space-y-12">
            {document.sections.map((section) => (
              <section key={section.title} className="border-b border-border pb-10 last:border-0">
                <h2 className="font-display text-2xl font-bold uppercase tracking-tight md:text-3xl">
                  {section.title}
                </h2>
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="mt-5 text-base font-light leading-8 text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-5 space-y-4 text-base font-light leading-7 text-muted-foreground">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-3">
                        <span className="mt-3 h-1.5 w-1.5 shrink-0 bg-primary" aria-hidden="true" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <aside className="h-fit border border-border bg-card p-6 lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
               {t("legalUi.center")}
            </p>
             <nav className="mt-5 space-y-3 text-sm" aria-label={t("legalUi.pages")}>
              {(Object.keys(PAGE_META) as LegalSlug[]).map((item) => (
                <Link
                  key={item}
                  href={PAGE_META[item].path}
                  className={`block transition-colors hover:text-primary ${item === slug ? "font-bold text-primary" : "text-muted-foreground"}`}
                >
                  {localizedDocuments[item].title}
                </Link>
              ))}
            </nav>
            <div className="mt-8 border-t border-border pt-6">
              <p className="text-sm leading-6 text-muted-foreground">
                 {t("legalUi.helpQuestion")}
              </p>
              <Link href="/help" className="mt-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
                 {t("legalUi.visitHelp")} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

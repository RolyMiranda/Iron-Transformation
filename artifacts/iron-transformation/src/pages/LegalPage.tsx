import { Accessibility, ArrowRight, Cookie, FileText, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";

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
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
      icon: ShieldCheck,
      sections: [
        {
          title: "Our commitment",
          paragraphs: [
            "Iron Transformation respects your privacy. This policy explains how Iron Transformation collects and uses personal information for our custom ironwork services, online store, customer support, and website operations.",
            "This policy applies to information submitted through this website, including quote requests, account registration, checkout, order tracking, review requests, contact forms, and conversations with Laura, our AI secretary.",
          ],
        },
        {
          title: "Information we collect",
          bullets: [
            "Contact and project details such as your name, email address, phone number, property address, project description, measurements, photos, and communication preferences.",
            "Store and order details such as delivery address, order contents, shipping information, and payment status. Payment card details are handled by Stripe and are not stored by Iron Transformation.",
            "Account information, including login credentials and activity needed to secure your account.",
            "Technical information such as browser, device, approximate location, pages visited, and consent choices. Optional analytics are used only when you allow them.",
          ],
        },
        {
          title: "How we use information",
          bullets: [
            "Respond to quote requests, schedule site visits, design and deliver projects, and provide customer support.",
            "Process store orders, payments, delivery coordination, returns, and order tracking.",
            "Send service messages, appointment updates, review invitations, or marketing messages only where permitted and with the controls described in the message.",
            "Protect the website, prevent fraud and abuse, maintain records, improve our services, and comply with legal obligations.",
          ],
        },
        {
          title: "Service providers and sharing",
          paragraphs: [
            "We share information only as needed to operate the business. Service providers may include Stripe for payments, Twilio for approved SMS communications, hosting and storage providers, email providers, delivery carriers, and analytics providers enabled with your consent. These providers may process information only for the services they provide to us.",
            "We do not sell your personal information. We may disclose information when required by law, to protect people or property, or in connection with a business transfer.",
          ],
        },
        {
          title: "Your choices and rights",
          paragraphs: [
            "You may ask us to access, correct, or delete personal information we hold about you, subject to legal and operational requirements. You can opt out of marketing email using its unsubscribe link or reply STOP to an SMS campaign. You can change optional cookie preferences from the footer at any time.",
            "To make a privacy request, email sales@irontrasnformation.com. We may need to verify your identity before completing a request.",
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
            "Iron Transformation · Clearwater, Florida · Serving all of Florida · sales@irontrasnformation.com · +1 813 797 2316",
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
            "Iron Transformation is a Clearwater, Florida custom ironwork studio serving customers throughout Florida.",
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
            "Stripe processes card payments securely. An order is subject to availability and is accepted when Iron Transformation confirms it. If we cannot fulfill an order, we will contact you and refund any amount paid for the unavailable item.",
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
            "Questions about these terms can be sent to sales@irontrasnformation.com or +1 813 797 2316. We may update these terms by posting a revised version with a new effective date.",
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
            "Inspect packages as soon as they arrive. Photograph visible damage and the packaging, keep the shipment, and contact us at sales@irontrasnformation.com within 48 hours so we can coordinate a carrier claim or replacement review. Carrier delays, weather, address issues, and events outside our reasonable control may change an estimate.",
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
            "For delivery help, include your order number and contact details when emailing sales@irontrasnformation.com. You can also call +1 813 797 2316 during business hours.",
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
            "Contact sales@irontrasnformation.com before sending anything back. Include your order number, the item involved, a description of the issue, and photographs when relevant. We will confirm whether the request qualifies and provide return instructions.",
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
            "We want to resolve issues fairly and quickly. Email sales@irontrasnformation.com or call +1 813 797 2316 with your order number.",
          ],
        },
      ],
    },
    cookies: {
      label: "Legal & privacy",
      title: "Cookie Policy",
      description: "Learn how Iron Transformation uses essential cookies and optional analytics technologies, and how to change your preferences.",
      updated: "August 5, 2026",
      updatedIso: "2026-08-05",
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
            "When you choose to accept optional cookies, we may collect limited usage information such as pages viewed, navigation events, and general device information to understand which parts of the website are useful. Optional analytics are not required to request a quote, browse the store, or contact us.",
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
            "Questions about cookies or privacy can be sent to sales@irontrasnformation.com. This policy may be updated when our website or analytics configuration changes.",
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
            "If you have difficulty using any part of the website, contact sales@irontrasnformation.com or +1 813 797 2316. Tell us the page, the task you were trying to complete, and the best way to reach you. We will work with you to provide the information or assistance you need.",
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
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith("es") ? "es" : "en";
  const localizedDocuments = DOCUMENTS[lang] ?? DOCUMENTS.en;
  const document = localizedDocuments[slug];
  const meta = PAGE_META[slug];
  const Icon = document.icon;
  const canonical = `https://irontransformation.com${meta.path}`;

  useSEO({
    title: meta.seoTitle,
    description: meta.seoDescription,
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
            {document.title}
          </h1>
          <p className="mt-8 max-w-2xl text-lg font-light leading-relaxed text-muted-foreground md:text-xl">
            {document.description}
          </p>
          <p className="mt-8 text-xs uppercase tracking-[0.16em] text-muted-foreground">
            <span className="font-bold">{lang === "es" ? "Última actualización" : "Last updated"}:</span>{" "}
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
              {lang === "es" ? "Centro legal" : "Legal center"}
            </p>
            <nav className="mt-5 space-y-3 text-sm" aria-label={lang === "es" ? "Páginas legales" : "Legal pages"}>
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
                {lang === "es" ? "¿Tienes una pregunta sobre un pedido o proyecto?" : "Have a question about an order or project?"}
              </p>
              <Link href="/help" className="mt-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
                {lang === "es" ? "Visita Ayuda" : "Visit Help"} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

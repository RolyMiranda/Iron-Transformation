import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Mail,
  Menu,
  Phone,
  Search,
  ShoppingCart,
  Star,
  X,
} from "lucide-react";
import "../styles.css";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/iron-transformation-design-system/components/ui/select";
import "./Current.css";
import "./PublicHeader.css";

type ProjectType = "Gate" | "Railing" | "Iron Door" | "Fence" | "Stair Railing" | "Other";

const projects = [
  {
    id: 1,
    title: "Custom Driveway Gate",
    city: "Clearwater",
    material: "Steel",
    style: "Modern",
    image: "/__mockup/images/gates-red-steel-driveway.jpg",
    alt: "Completed custom red steel driveway gate installation",
  },
  {
    id: 2,
    title: "Pedestrian Garden Gate",
    city: "Safety Harbor",
    material: "Wrought iron",
    style: "Classic",
    image: "/__mockup/images/gates-red-steel-pedestrian.jpg",
    alt: "Completed custom pedestrian gate installation",
  },
  {
    id: 3,
    title: "Residential Entry Gate",
    city: "Largo",
    material: "Steel",
    style: "Ornamental",
    image: "/__mockup/images/gate-hero-verified.jpg",
    alt: "Custom iron entry gate at a residential property",
  },
];

const testimonials = [
  {
    id: 1,
    rating: 5,
    reviewText: "The team understood exactly what we wanted and the finished gate looks beautiful.",
    customerName: "A Clearwater homeowner",
  },
  {
    id: 2,
    rating: 5,
    reviewText: "Professional from the first conversation through the installation.",
    customerName: "A Pinellas County customer",
  },
];

function Link({
  href,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href} {...props}>{children}</a>;
}

const headerLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/virtual-showroom", label: "Showroom" },
  { href: "/shop", label: "Shop" },
  { href: "/help", label: "Help" },
];

const headerServiceLinks = [
  { href: "/gates", label: "Gates" },
  { href: "/portfolio", label: "Projects" },
  { href: "/fencing", label: "Fencing" },
  { href: "/railings", label: "Railings" },
  { href: "/stairs", label: "Stair railings" },
  { href: "/iron-doors", label: "Iron doors" },
];

function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);

  return (
    <header className="fixed top-0 z-[100] isolate w-full border-b border-border/80 bg-background/95 py-4 backdrop-blur-md transition-all duration-300">
      <div className="container mx-auto flex items-center justify-between px-4 sm:px-6 md:px-12">
        <Link href="/" aria-label="Iron Transformation home">
          <span className="inline-flex cursor-pointer items-center px-3 py-1.5 transition-transform hover:scale-105">
            <img src="/__mockup/images/logo.png" alt="Iron Transformation logo" width={1913} height={896} decoding="async" className="h-10 w-auto object-contain md:h-12" />
          </span>
        </Link>

        <nav className="hidden shrink-0 items-center gap-3 2xl:flex 2xl:gap-4" aria-label="Main navigation">
          {headerLinks.map((link) => (
            <Link key={link.href} href={link.href} className="whitespace-nowrap text-xs font-medium uppercase tracking-widest text-foreground/80 transition-colors hover:text-primary">
              {link.label}
            </Link>
          ))}
          <Link href="/gates" className="public-nav-gate inline-flex items-center gap-2 whitespace-nowrap pb-1 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            Gates
          </Link>
          <div className="relative">
            <button type="button" onClick={() => setServicesOpen((open) => !open)} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium uppercase tracking-widest text-foreground/80 transition-colors hover:text-primary" aria-haspopup="menu" aria-expanded={servicesOpen}>
              Services <ChevronDown className={`h-3.5 w-3.5 transition-transform ${servicesOpen ? "rotate-180" : ""}`} />
            </button>
            {servicesOpen && (
              <div className="absolute left-1/2 top-full z-50 w-56 -translate-x-1/2 border border-border bg-background p-2 shadow-xl" role="menu">
                {headerServiceLinks.map((link) => (
                  <Link key={link.href} href={link.href} onClick={() => setServicesOpen(false)} className="block px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] text-foreground transition-colors hover:bg-primary hover:text-primary-foreground" role="menuitem">
                    {link.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 border border-border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-foreground/70" aria-label="Language">
            <span className="text-primary">EN</span><span className="text-border">|</span><span className="text-foreground/40">ES</span>
          </div>
          <Link href="/search" className="inline-flex h-10 w-10 items-center justify-center text-foreground/80 transition-colors hover:text-primary" aria-label="Search">
            <Search className="h-5 w-5" />
          </Link>
          <Link href="/cart" className="inline-flex h-10 w-10 items-center justify-center text-foreground/80 transition-colors hover:text-primary" aria-label="Cart">
            <ShoppingCart className="h-5 w-5" />
          </Link>
          <a href="tel:+18137972316" className="inline-flex h-10 items-center gap-2 whitespace-nowrap border border-primary/50 px-3 text-xs font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary hover:text-primary" data-testid="link-header-phone">
            <Phone className="h-3.5 w-3.5 text-primary" />
            <span>+1 813 797 2316</span>
          </a>
          <Link href="/quote" className="inline-flex">
            <span className="flex h-10 items-center gap-2 whitespace-nowrap bg-primary px-5 text-xs font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90">
              Free estimate <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </nav>

        <div className="flex items-center gap-1 sm:gap-3 2xl:hidden">
          <Link href="/search" className="inline-flex h-10 w-10 items-center justify-center text-foreground/80 hover:text-primary" aria-label="Search">
            <Search className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-1 border border-border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-foreground/70" aria-label="Language">
            <span className="text-primary">EN</span><span className="text-border">|</span><span className="text-foreground/40">ES</span>
          </div>
          <Link href="/quote" className="inline-flex min-h-10 items-center justify-center gap-1 bg-primary px-3 text-[9px] font-bold uppercase tracking-wide text-primary-foreground">
            Estimate
          </Link>
          <Link href="/cart" className="relative inline-flex h-10 w-10 items-center justify-center text-foreground/80 transition-colors hover:text-primary" aria-label="Cart">
            <ShoppingCart className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center text-foreground transition-colors hover:text-primary"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-navigation"
            data-testid="button-mobile-navigation"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      <div
        id="public-mobile-navigation"
        role="region"
        aria-label="Main navigation"
        aria-hidden={!mobileMenuOpen}
        className={`absolute left-0 right-0 top-full z-[101] touch-pan-y overscroll-contain border-b border-border bg-background transition-all duration-300 2xl:hidden ${
          mobileMenuOpen ? "pointer-events-auto max-h-[calc(100dvh-4.5rem)] overflow-y-auto py-8" : "pointer-events-none max-h-0 overflow-hidden"
        }`}
      >
        <div className="container mx-auto flex flex-col gap-6 px-6 pb-20">
          <div role="search" className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
            <input aria-label="Search" placeholder="Search..." className="h-14 w-full border border-border bg-card pl-12 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
          </div>
          {headerLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)} className="text-2xl font-serif uppercase tracking-widest text-foreground transition-colors hover:text-primary">
              {link.label}
            </Link>
          ))}
          <Link href="/gates" onClick={() => setMobileMenuOpen(false)} className="public-nav-gate inline-flex items-center gap-3 pb-3 text-2xl font-serif uppercase tracking-widest text-foreground">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />Gates
          </Link>
          <div className="border-y border-border/70 py-4">
            <button type="button" onClick={() => setServicesOpen((open) => !open)} className="flex w-full items-center justify-between text-2xl font-serif uppercase tracking-widest text-foreground" aria-expanded={servicesOpen}>
              Services <ChevronDown className="h-5 w-5 text-primary" />
            </button>
            {servicesOpen && (
              <div className="mt-4 flex flex-col gap-4 border-l border-primary pl-4">
                {headerServiceLinks.map((link) => (
                  <Link key={link.href} href={link.href} onClick={() => { setMobileMenuOpen(false); setServicesOpen(false); }} className="text-base font-bold uppercase tracking-[0.14em] text-foreground/80 transition-colors hover:text-primary">
                    {link.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <a href="tel:+18137972316" onClick={() => setMobileMenuOpen(false)} className="inline-flex items-center gap-3 border border-primary/50 px-5 py-4 text-lg font-bold uppercase tracking-widest text-primary">
            <Phone className="h-5 w-5" />Call
          </a>
          <Link href="/quote" onClick={() => setMobileMenuOpen(false)} className="mt-4 inline-flex h-12 items-center justify-center bg-primary px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground">
            Get a quote
          </Link>
          <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="text-base font-bold uppercase tracking-[0.14em] text-foreground/80 hover:text-primary">
            Contact
          </Link>
        </div>
      </div>
    </header>
  );
}

export default function Current() {
  const [quickQuoteStep, setQuickQuoteStep] = useState<1 | 2 | 3>(1);
  const [quickQuoteSent, setQuickQuoteSent] = useState(false);
  const [project, setProject] = useState<ProjectType>("Gate");
  const [businessPhone] = useState("+1 813 797 2316");
  const phoneHref = `tel:${businessPhone.replace(/[^\d+]/g, "")}`;
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reveals = Array.from(document.querySelectorAll<HTMLElement>("[data-home-reveal]"));
    if (!reducedMotion.matches && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("home-is-visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
      reveals.forEach((element) => observer.observe(element));
      return () => observer.disconnect();
    }
    reveals.forEach((element) => element.classList.add("home-is-visible"));
    return undefined;
  }, []);

  return (
    <>
      <PublicHeader />
      <div className="public-layout-main" style={{ paddingTop: "7rem" }}>
    <main className="home-editorial-page" data-testid="home-content">
      <section className="home-editorial-hero" aria-labelledby="home-editorial-title">
        <div className="home-editorial-container home-editorial-hero-grid">
          <div className="home-editorial-hero-copy" data-home-reveal>
            <p className="home-editorial-eyebrow">Custom gates · Made for your property</p>
            <h1 id="home-editorial-title" data-testid="heading-home-hero">
              Custom iron gates and fencing.<br /><em>Made for arrival.</em>
            </h1>
            <p className="home-editorial-hero-description">
              Designed, fabricated and installed by one team in Clearwater.
            </p>
            <a className="home-editorial-button" href="#quote" data-testid="link-home-hero-quote">
              Request a quote <ArrowUpRight aria-hidden="true" />
            </a>
            <Link className="home-editorial-secondary-link" href="/virtual-showroom" data-testid="link-home-hero-showroom">
              Explore the showroom <ArrowUpRight aria-hidden="true" />
            </Link>
            <a className="home-editorial-phone" href={phoneHref} data-testid="link-home-hero-phone">
              <Phone aria-hidden="true" /> Call {businessPhone}
            </a>
            <p className="home-editorial-note">Architectural ironwork for entrances, boundaries and interior spaces.</p>
          </div>
          <div className="home-editorial-hero-photo" data-home-parallax data-home-reveal>
            <video
              src="/__mockup/videos/home-hero-reel.mp4"
              poster="/__mockup/images/showroom-gate-gallery-example.webp"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              role="img"
              aria-label="Iron Transformation showroom featuring custom iron gate designs"
              width={1024}
              height={576}
              data-testid="img-home-hero-gate"
            />
          </div>
        </div>
      </section>

      <section id="quote" className="home-editorial-container home-editorial-estimate" aria-labelledby="home-estimate-title" data-home-reveal>
        <form
          className="home-editorial-estimate-card"
          onSubmit={(event) => {
            event.preventDefault();
            if (quickQuoteStep < 3) setQuickQuoteStep((quickQuoteStep + 1) as 2 | 3);
            else setQuickQuoteSent(true);
          }}
          data-testid="form-home-quick-quote"
        >
          <div className="home-editorial-estimate-heading">
            <div>
              <h2 id="home-estimate-title" data-testid="heading-home-estimate">Tell us about your project.</h2>
              <p>No design selected? We can help.</p>
            </div>
            <span>No-obligation request</span>
          </div>
          {!quickQuoteSent && (
            <div className="home-editorial-stepper" aria-label={`Step ${quickQuoteStep} of 3`}>
              <div className="home-editorial-stepper-heading">
                <span>Step {quickQuoteStep} of 3</span>
                <span>{quickQuoteStep === 1 ? "Contact and project" : quickQuoteStep === 2 ? "Details and photos" : "Review and send"}</span>
              </div>
              <div className="home-editorial-stepper-track" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={quickQuoteStep} aria-label="Quote progress">
                <span style={{ width: `${(quickQuoteStep / 3) * 100}%` }} />
              </div>
            </div>
          )}
          {quickQuoteSent ? (
            <div className="home-editorial-success" role="status" data-testid="status-home-quote-success">
              <Check aria-hidden="true" />
              <div>
                <strong>Request received</strong>
                <p>We received your request. Our team will contact you to review the details.</p>
              </div>
            </div>
          ) : (
            <>
              {quickQuoteStep === 1 && (
                <div className="home-editorial-form-grid">
                  <label>
                    <span>Full name *</span>
                    <Input id="home-quote-name" required minLength={2} maxLength={160} type="text" autoComplete="name" data-testid="input-home-quote-name" />
                  </label>
                  <label>
                    <span>Email address (optional)</span>
                    <Input id="home-quote-email" type="email" autoComplete="email" inputMode="email" data-testid="input-home-quote-email" />
                  </label>
                  <label>
                    <span>Phone number (optional)</span>
                    <Input id="home-quote-phone" minLength={7} maxLength={40} type="tel" autoComplete="tel" inputMode="tel" data-testid="input-home-quote-phone" />
                  </label>
                  <p id="home-quote-contact-hint" className="home-editorial-contact-hint">Provide a valid email address or phone number. You may include both.</p>
                  <label>
                    <span>ZIP code *</span>
                    <Input id="home-quote-zip" required type="text" autoComplete="postal-code" inputMode="numeric" pattern="[0-9]{5}(-[0-9]{4})?" maxLength={10} data-testid="input-home-quote-zip" />
                  </label>
                  <label>
                    <span>Project type *</span>
                    <Select value={project} onValueChange={(value) => setProject(value as ProjectType)}>
                      <SelectTrigger id="home-quote-project" className="home-editorial-select" aria-label="Project type" data-testid="select-home-quote-project">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gate">Gate</SelectItem>
                        <SelectItem value="Railing">Railing</SelectItem>
                        <SelectItem value="Iron Door">Iron Door</SelectItem>
                        <SelectItem value="Fence">Fence</SelectItem>
                        <SelectItem value="Stair Railing">Stair Railing</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                </div>
              )}
              {quickQuoteStep === 2 && (
                <div className="home-editorial-form-grid home-editorial-project-step">
                  <label className="home-editorial-details">
                    <span>Project details (optional)</span>
                    <textarea id="home-quote-details" rows={4} />
                  </label>
                  <label className="home-editorial-details">
                    <span>Approximate dimensions (optional)</span>
                    <Input id="home-quote-dimensions" type="text" />
                  </label>
                  <div className="home-editorial-photo-upload">
                    <strong>Reference photos (optional)</strong>
                    <p>JPG, PNG, WebP, GIF, or HEIC · up to 6 photos, 20 MB each.</p>
                    <Button type="button" variant="outline">Add photos (0/6)</Button>
                  </div>
                </div>
              )}
              {quickQuoteStep === 3 && (
                <dl className="home-editorial-request-review" data-testid="home-quote-review">
                  <div><dt>Project</dt><dd>{project}</dd></div>
                  <div><dt>Next step</dt><dd>Our team will review your project and follow up.</dd></div>
                </dl>
              )}
              <div className="home-editorial-form-submit">
                {quickQuoteStep > 1 && (
                  <Button type="button" variant="outline" onClick={() => setQuickQuoteStep((quickQuoteStep - 1) as 1 | 2)}>Back</Button>
                )}
                <Button type="submit" data-testid={quickQuoteStep === 3 ? "button-home-quote-submit" : `button-home-quote-next-${quickQuoteStep}`}>
                  {quickQuoteStep === 3 ? "Send quote request" : quickQuoteStep === 1 ? "Continue to details" : "Review request"}
                  <ArrowUpRight aria-hidden="true" />
                </Button>
                {quickQuoteStep === 3 && <p>Our team will review your project and get in touch to discuss the details.</p>}
              </div>
              {quickQuoteStep === 3 && (
                <div className="home-editorial-mail-link">
                  <a href="mailto:sales@irontransformation.com"><Mail aria-hidden="true" /> Or prepare an email with these details</a>
                  <p>Your email app will open; press Send to deliver the request.</p>
                </div>
              )}
            </>
          )}
        </form>
      </section>

      <section id="gates" className="home-editorial-container home-editorial-section" aria-labelledby="home-gates-title">
        <div className="home-editorial-section-heading" data-home-reveal>
          <div>
            <p className="home-editorial-eyebrow">Completed installations</p>
            <h2 id="home-gates-title" data-testid="heading-home-gates">Real work, on real properties.</h2>
            <p>Recent gate projects completed by our team.</p>
          </div>
          <Link href="/gates/portfolio" className="home-editorial-all-work" data-testid="link-home-all-gate-work">View gate portfolio <ArrowUpRight aria-hidden="true" /></Link>
        </div>
        <div className="home-editorial-gate-grid" data-testid="grid-home-completed-gates">
          {projects.map((item, index) => (
            <article className="home-editorial-gate-card" key={item.id} data-testid={`card-home-completed-gate-${item.id}`}>
              <Link href="/gates/portfolio" className="home-editorial-project-image-link">
                <img src={item.image} alt={item.alt} loading={index < 3 ? "eager" : "lazy"} decoding="async" />
              </Link>
              <div>
                <p className="home-editorial-card-index">Completed installation</p>
                <h3>{item.title}</h3>
                <p className="home-editorial-project-city">{item.city}</p>
                <p className="home-editorial-project-meta">{item.material} · {item.style}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="process" className="home-editorial-container home-editorial-process" aria-labelledby="home-process-title">
        <div className="home-editorial-process-photo" data-home-parallax data-home-reveal>
          <img src="/__mockup/images/showroom-stair-railings-oct-2026.webp" alt="Iron Transformation team member reviewing custom iron gates and stair railings in the workshop showroom" loading="lazy" decoding="async" />
        </div>
        <div className="home-editorial-process-copy" data-home-reveal>
          <p className="home-editorial-eyebrow">Made with purpose</p>
          <h2 id="home-process-title">From your idea<br />to installation.</h2>
          <p>One team for design, fabrication and installation.</p>
          <ol>
            {[
              ["Share your idea", "Tell us what you need and include reference photos if you have them."],
              ["Review the space", "We confirm dimensions, materials and installation details."],
              ["Design and approval", "We agree on the design and scope before fabrication."],
              ["Fabrication and installation", "We fabricate the piece and coordinate its installation."],
            ].map(([title, description], index) => (
              <li key={title} data-testid={`step-home-process-${index + 1}`}>
                <span>0{index + 1}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="home-editorial-container home-editorial-estimate-factors" aria-labelledby="home-estimate-factors-title" data-home-reveal>
        <div>
          <p className="home-editorial-eyebrow">What shapes an estimate</p>
          <h2 id="home-estimate-factors-title">Every project has its own dimensions.</h2>
          <p>Scope and cost depend on your property conditions and design choices. We do not publish generic prices because each piece is made to measure.</p>
        </div>
        <ul>
          <li>Opening width, height, grade and mounting conditions</li>
          <li>Material, finish and level of detail</li>
          <li>Hardware, automation and access requirements</li>
          <li>Site preparation and installation scope</li>
        </ul>
        <a href="#quote" className="home-editorial-inline-cta">Tell us what you need <ArrowUpRight aria-hidden="true" /></a>
      </section>

      <section className="home-editorial-testimonials" aria-labelledby="home-testimonials-title" data-home-reveal>
        <div className="home-editorial-container">
          <p className="home-editorial-eyebrow">Customer words</p>
          <h2 id="home-testimonials-title">A customer’s experience, in their own words.</h2>
          <div className="home-editorial-testimonial-grid">
            {testimonials.map((testimonial) => (
              <figure className="home-editorial-testimonial" key={testimonial.id} data-testid={`card-home-testimonial-${testimonial.id}`}>
                <div className="home-editorial-rating" aria-label={`${testimonial.rating} / 5`}>
                  {Array.from({ length: testimonial.rating }, (_, index) => <Star key={index} aria-hidden="true" />)}
                  <span>{testimonial.rating} / 5</span>
                </div>
                <blockquote>“{testimonial.reviewText}”</blockquote>
                <figcaption>{testimonial.customerName}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="home-editorial-container home-editorial-section home-editorial-services" aria-labelledby="home-services-title">
        <div className="home-editorial-section-heading" data-home-reveal>
          <div>
            <p className="home-editorial-eyebrow">A complete approach</p>
            <h2 id="home-services-title">Complete the look of your property.</h2>
          </div>
        </div>
        <div className="home-editorial-service-grid">
          {[
            { key: "fencing", title: "Fencing", image: "/__mockup/images/showroom-v5-fencing.webp", alt: "Custom iron perimeter fencing and matching walkway fence at a Florida property" },
            { key: "railings", title: "Railings", image: "/__mockup/images/railing-staircase-01.jpg", alt: "Installed custom iron stair railing with decorative scrollwork" },
            { key: "iron-doors", title: "Entry doors", image: "/__mockup/images/door-hero-verified.jpg", alt: "Installed custom iron double entry door with glass and scrollwork" },
            { key: "stairs", title: "Staircases", image: "/__mockup/images/modern-geometric-stair-01.jpg", alt: "Modern interior staircase with custom iron geometric railings" },
          ].map((service) => (
            <Link href={`/${service.key}`} className="home-editorial-service-card" key={service.key} data-home-reveal data-testid={`link-home-service-${service.key}`}>
              <img src={service.image} alt={service.alt} loading="lazy" decoding="async" />
              <h3>{service.title}<ArrowUpRight aria-hidden="true" /></h3>
            </Link>
          ))}
        </div>
      </section>

      <section id="showroom" className="home-editorial-container home-editorial-showroom" aria-labelledby="home-showroom-title">
        <div className="home-editorial-showroom-card" data-home-reveal>
          <img src="/__mockup/images/showroom-clean.png" alt="Iron Transformation virtual showroom featuring custom gates, entry doors and stair railings" loading="lazy" decoding="async" />
          <div>
            <p className="home-editorial-eyebrow">Explore at your own pace</p>
            <h2 id="home-showroom-title">Need inspiration?<br /><em>Explore our showroom.</em></h2>
            <p>Browse modern and ornamental designs. Save your ideas, then tell us what you have in mind.</p>
            <Link href="/virtual-showroom" data-testid="link-home-virtual-showroom">Explore the showroom <ArrowUpRight aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="home-editorial-closing" data-home-reveal>
        <div className="home-editorial-container home-editorial-closing-inner">
          <div>
            <h2>Let’s build your entrance.</h2>
            <p>Tell us what you have in mind. We’ll help with the next step.</p>
          </div>
          <div>
            <a className="home-editorial-button" href="#quote" data-testid="link-home-closing-quote">Request a quote <ArrowUpRight aria-hidden="true" /></a>
            <a href={phoneHref} data-testid="link-home-closing-phone">Call {businessPhone}</a>
          </div>
        </div>
      </section>
      <nav className="home-mobile-actions" aria-label="Contact actions">
        <a href={phoneHref} data-testid="link-home-mobile-call"><Phone aria-hidden="true" />Call</a>
        <a href="#quote" data-testid="link-home-mobile-quote">Request a quote <ArrowUpRight aria-hidden="true" /></a>
      </nav>
    </main>
      </div>
    </>
  );
}

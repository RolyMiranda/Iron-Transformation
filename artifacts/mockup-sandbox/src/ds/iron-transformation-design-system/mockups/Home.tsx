import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  MapPin,
  Menu,
  Search,
  ShoppingCart,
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
import "./Home.css";
import "./PublicHeader.css";

type ProjectType = "Gate" | "Entry door" | "Fencing" | "Railing" | "Staircase" | "Other";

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

function Link({
  href,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href} {...props}>{children}</a>;
}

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
            <span className="text-primary">813</span>
            <span>797 2316</span>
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
          <Link href="/quote" className="inline-flex min-h-10 items-center justify-center gap-1 bg-primary px-3 text-[9px] font-bold uppercase tracking-wide text-primary-foreground">Estimate</Link>
          <Link href="/cart" className="relative inline-flex h-10 w-10 items-center justify-center text-foreground/80 transition-colors hover:text-primary" aria-label="Cart">
            <ShoppingCart className="h-5 w-5" />
          </Link>
          <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} className="flex h-10 w-10 items-center justify-center text-foreground transition-colors hover:text-primary" aria-label={mobileMenuOpen ? "Close menu" : "Open menu"} aria-expanded={mobileMenuOpen} aria-controls="public-mobile-navigation" data-testid="button-mobile-navigation">
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      <div id="public-mobile-navigation" role="region" aria-label="Main navigation" aria-hidden={!mobileMenuOpen} className={`absolute left-0 right-0 top-full z-[101] touch-pan-y overscroll-contain border-b border-border bg-background transition-all duration-300 2xl:hidden ${mobileMenuOpen ? "pointer-events-auto max-h-[calc(100dvh-4.5rem)] overflow-y-auto py-8" : "pointer-events-none max-h-0 overflow-hidden"}`}>
        <div className="container mx-auto flex flex-col gap-6 px-6 pb-20">
          <div role="search" className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
            <input aria-label="Search" placeholder="Search..." className="h-14 w-full border border-border bg-card pl-12 pr-4 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
          </div>
          {headerLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setMobileMenuOpen(false)} className="text-2xl font-serif uppercase tracking-widest text-foreground transition-colors hover:text-primary">{link.label}</Link>
          ))}
          <Link href="/gates" onClick={() => setMobileMenuOpen(false)} className="public-nav-gate inline-flex items-center gap-3 pb-3 text-2xl font-serif uppercase tracking-widest text-foreground">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />Gates
          </Link>
          <div className="border-y border-border/70 py-4">
            <button type="button" onClick={() => setServicesOpen((open) => !open)} className="flex w-full items-center justify-between text-2xl font-serif uppercase tracking-widest text-foreground" aria-expanded={servicesOpen}>
              Services <ChevronDown className="h-5 w-5 text-primary" />
            </button>
            {servicesOpen && <div className="mt-4 flex flex-col gap-4 border-l border-primary pl-4">
              {headerServiceLinks.map((link) => <Link key={link.href} href={link.href} onClick={() => { setMobileMenuOpen(false); setServicesOpen(false); }} className="text-base font-bold uppercase tracking-[0.14em] text-foreground/80 transition-colors hover:text-primary">{link.label}</Link>)}
            </div>}
          </div>
          <Link href="/quote" onClick={() => setMobileMenuOpen(false)} className="mt-4 inline-flex h-12 items-center justify-center bg-primary px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground">Get a quote</Link>
          <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="text-base font-bold uppercase tracking-[0.14em] text-foreground/80 hover:text-primary">Contact</Link>
        </div>
      </div>
    </header>
  );
}

type PinCategory = "All pins" | "Gates" | "Doors" | "Railings" | "Fencing" | "Lighting";

const pinCategoryFilters: PinCategory[] = ["All pins", "Gates", "Doors", "Railings", "Fencing", "Lighting"];

// Snapshot of the currently published showroom pins from /api/showroom.
const showroomPinCards = [
  { id: "lobby:lobby-rails", room: "Main Showroom", category: "Railings", title: "Explore railings", image: "/__mockup/images/home-showroom-pins/main-entry.webp", imagePosition: "35%", alt: "Main Showroom scene with the Explore railings pin" },
  { id: "lobby:lobby-doors", room: "Main Showroom", category: "Doors", title: "Explore doors", image: "/__mockup/images/home-showroom-pins/main-entry.webp", imagePosition: "52%", alt: "Main Showroom scene with the Explore doors pin" },
  { id: "lobby:lobby-gates", room: "Main Showroom", category: "Gates", title: "Explore gates", image: "/__mockup/images/home-showroom-pins/main-entry.webp", imagePosition: "27%", alt: "Main Showroom scene with the Explore gates pin" },
  { id: "lobby:lobby-lights", room: "Main Showroom", category: "Lighting", title: "Explore lighting", image: "/__mockup/images/home-showroom-pins/main-entry.webp", imagePosition: "75%", alt: "Main Showroom scene with the Explore lighting pin" },
  { id: "gallery:single-gates", room: "Gate Collection", category: "Gates", title: "Single Gates", image: "/__mockup/images/home-showroom-pins/gate-gallery.webp", imagePosition: "25%", alt: "Gate Collection showroom scene with the Single Gates pin" },
  { id: "gallery:double-gates", room: "Gate Collection", category: "Gates", title: "Double Gates", image: "/__mockup/images/home-showroom-pins/gate-gallery.webp", imagePosition: "74%", alt: "Gate Collection showroom scene with the Double Gates pin" },
  { id: "upper:vertical", room: "Upper Floor", category: "Railings", title: "Vertical Pickets", image: "/__mockup/images/home-showroom-pins/upper-railings.webp", imagePosition: "14%", alt: "Upper Floor showroom scene with the Vertical Pickets pin" },
  { id: "upper:horizontal", room: "Upper Floor", category: "Railings", title: "Horizontal Rails", image: "/__mockup/images/home-showroom-pins/upper-railings.webp", imagePosition: "39%", alt: "Upper Floor showroom scene with the Horizontal Rails pin" },
  { id: "upper:glass", room: "Upper Floor", category: "Railings", title: "Glass Panels", image: "/__mockup/images/home-showroom-pins/upper-railings.webp", imagePosition: "65%", alt: "Upper Floor showroom scene with the Glass Panels pin" },
  { id: "upper:geometric", room: "Upper Floor", category: "Railings", title: "Geometric Panels", image: "/__mockup/images/home-showroom-pins/upper-railings.webp", imagePosition: "88%", alt: "Upper Floor showroom scene with the Geometric Panels pin" },
  { id: "exterior:driveway", room: "Outdoor Entrance", category: "Gates", title: "Driveway Gates", image: "/__mockup/images/home-showroom-pins/exterior-entry.webp", imagePosition: "25%", alt: "Outdoor Entrance scene with the Driveway Gates pin" },
  { id: "exterior:pedestrian", room: "Outdoor Entrance", category: "Doors", title: "Pedestrian Doors", image: "/__mockup/images/home-showroom-pins/exterior-entry.webp", imagePosition: "46%", alt: "Outdoor Entrance scene with the Pedestrian Doors pin" },
  { id: "exterior:exterior-fence", room: "Outdoor Entrance", category: "Fencing", title: "Matching Fencing", image: "/__mockup/images/home-showroom-pins/exterior-entry.webp", imagePosition: "67%", alt: "Outdoor Entrance scene with the Matching Fencing pin" },
  { id: "exterior:exterior-light", room: "Outdoor Entrance", category: "Lighting", title: "Entry Lighting", image: "/__mockup/images/home-showroom-pins/exterior-entry.webp", imagePosition: "87%", alt: "Outdoor Entrance scene with the Entry Lighting pin" },
  { id: "terrace:terrace-horizontal", room: "Terrace & Balconies", category: "Railings", title: "Horizontal Rails", image: "/__mockup/images/home-showroom-pins/terrace.webp", imagePosition: "22%", alt: "Terrace & Balconies scene with the Horizontal Rails pin" },
  { id: "terrace:terrace-vertical", room: "Terrace & Balconies", category: "Railings", title: "Vertical Pickets", image: "/__mockup/images/home-showroom-pins/terrace.webp", imagePosition: "51%", alt: "Terrace & Balconies scene with the Vertical Pickets pin" },
  { id: "terrace:terrace-stair", room: "Terrace & Balconies", category: "Railings", title: "Exterior Stairs", image: "/__mockup/images/home-showroom-pins/terrace.webp", imagePosition: "78%", alt: "Terrace & Balconies scene with the Exterior Stairs pin" },
  { id: "fencing:fence-pickets", room: "Fencing Garden", category: "Fencing", title: "Vertical Fencing", image: "/__mockup/images/home-showroom-pins/fencing.webp", imagePosition: "20%", alt: "Fencing Garden scene with the Vertical Fencing pin" },
  { id: "fencing:fence-privacy", room: "Fencing Garden", category: "Fencing", title: "Privacy Fencing", image: "/__mockup/images/home-showroom-pins/fencing.webp", imagePosition: "50%", alt: "Fencing Garden scene with the Privacy Fencing pin" },
  { id: "fencing:fence-geometry", room: "Fencing Garden", category: "Fencing", title: "Geometric Fencing", image: "/__mockup/images/home-showroom-pins/fencing.webp", imagePosition: "80%", alt: "Fencing Garden scene with the Geometric Fencing pin" },
  { id: "stairs:straight-stair", room: "Staircase Gallery", category: "Railings", title: "Straight Stairs", image: "/__mockup/images/home-showroom-pins/stairs.webp", imagePosition: "20%", alt: "Staircase Gallery scene with the Straight Stairs pin" },
  { id: "stairs:quarter-stair", room: "Staircase Gallery", category: "Railings", title: "Quarter Turn", image: "/__mockup/images/home-showroom-pins/stairs.webp", imagePosition: "50%", alt: "Staircase Gallery scene with the Quarter Turn pin" },
  { id: "stairs:spiral-stair", room: "Staircase Gallery", category: "Railings", title: "Spiral Stairs", image: "/__mockup/images/home-showroom-pins/stairs.webp", imagePosition: "80%", alt: "Staircase Gallery scene with the Spiral Stairs pin" },
  { id: "luminaires:luminaire-01", room: "Luminaire Gallery", category: "Lighting", title: "01 · Linear Slots", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "8%", alt: "Luminaire Gallery scene with the Linear Slots pin" },
  { id: "luminaires:luminaire-02", room: "Luminaire Gallery", category: "Lighting", title: "02 · Geometry", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "24%", alt: "Luminaire Gallery scene with the Geometry pin" },
  { id: "luminaires:luminaire-03", room: "Luminaire Gallery", category: "Lighting", title: "03 · Tropical Leaf", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "41%", alt: "Luminaire Gallery scene with the Tropical Leaf pin" },
  { id: "luminaires:luminaire-04", room: "Luminaire Gallery", category: "Lighting", title: "04 · Mountain Lines", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "59%", alt: "Luminaire Gallery scene with the Mountain Lines pin" },
  { id: "luminaires:luminaire-05", room: "Luminaire Gallery", category: "Lighting", title: "05 · Horse & Horseshoes", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "76%", alt: "Luminaire Gallery scene with the Horse & Horseshoes pin" },
  { id: "luminaires:luminaire-06", room: "Luminaire Gallery", category: "Lighting", title: "06 · Horseshoes & Star", image: "/__mockup/images/home-showroom-pins/luminaires.webp", imagePosition: "93%", alt: "Luminaire Gallery scene with the Horseshoes & Star pin" },
];

// Latest completed projects with public photographs, read from the current portfolio feed.
const workCards = [
  { id: 78, title: "Custom Red Steel Driveway & Pedestrian Gates", place: "St. Petersburg, FL", type: "Gates", image: "/__mockup/images/home-real-work/red-steel-driveway.webp", alt: "A coordinated red steel gate system for a Florida property, pairing a full-width driveway entrance with a matching pedestrian gate.", href: "/portfolio/custom-red-steel-driveway-pedestrian-gates" },
  { id: 77, title: "St. Petersburg Custom Driveway & Pedestrian Gates", place: "St. Petersburg, FL", type: "Gates", image: "/__mockup/images/home-real-work/st-petersburg-gate-pair.webp", alt: "A custom powder-coated steel gate set designed as one continuous arrival: a double driveway gate paired with a matching pedestrian gate.", href: "/portfolio/st-petersburg-custom-driveway-pedestrian-gates" },
  { id: 76, title: "Snell Isle Custom Double Driveway Gate", place: "St. Petersburg, FL", type: "Gates", image: "/__mockup/images/home-real-work/snell-isle-double-gate.webp", alt: "A custom powder-coated steel driveway gate and matching pedestrian gate for a Snell Isle residence in St. Petersburg, Florida.", href: "/portfolio/snell-isle-custom-double-driveway-gate" },
  { id: 75, title: "Exterior Spiral Staircase", place: "Tampa Bay, FL", type: "Stairs", image: "/__mockup/images/home-real-work/exterior-spiral-stairs.webp", alt: "A compact exterior spiral staircase with matching balcony guards, curved pickets, and a dark finish that complements the light siding.", href: "/portfolio/tampa-bay-exterior-spiral-staircase" },
  { id: 74, title: "Lakeside Exterior Stair Railings", place: "Tampa Bay, FL", type: "Stairs", image: "/__mockup/images/home-real-work/lakeside-stair-rails.webp", alt: "A dark ornamental exterior stair railing overlooking the water, combining open vertical pickets, circular accents, and forged details.", href: "/portfolio/tampa-bay-lakeside-exterior-stair-railings" },
  { id: 73, title: "Horizontal Metal Stair Railings", place: "Tampa Bay, FL", type: "Stairs", image: "/__mockup/images/home-real-work/horizontal-stair-rails.webp", alt: "A minimalist interior stair railing built from crisp horizontal steel lines, keeping a narrow stairwell open, bright, and easy to navigate.", href: "/portfolio/tampa-bay-horizontal-metal-stair-railings" },
];

const locations = [
  { name: "St. Petersburg", count: 3, x: "34%", y: "70%" },
  { name: "Tampa Bay", count: 23, x: "62%", y: "37%" },
];

export default function Home() {
  const [project, setProject] = useState<ProjectType>("Gate");
  const [submitted, setSubmitted] = useState(false);
  const [activePinCategory, setActivePinCategory] = useState<PinCategory>("All pins");
  const [heroAutoplayEnabled, setHeroAutoplayEnabled] = useState(false);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const visiblePinCards = showroomPinCards
    .map((pin, index) => ({ ...pin, number: index + 1 }))
    .filter((pin) => activePinCategory === "All pins" || pin.category === activePinCategory);

  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPlayback = () => {
      const shouldPlay = !reducedMotion.matches;
      setHeroAutoplayEnabled(shouldPlay);
      if (!shouldPlay) {
        video.pause();
        return;
      }
      void video.play().catch(() => undefined);
    };
    syncPlayback();
    reducedMotion.addEventListener("change", syncPlayback);
    return () => reducedMotion.removeEventListener("change", syncPlayback);
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const revealTargets = Array.from(document.querySelectorAll<HTMLElement>(".iron-home [data-home-reveal]"));
    if (reducedMotion.matches || !("IntersectionObserver" in window)) {
      revealTargets.forEach((element) => element.classList.add("home-is-visible"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("home-is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    revealTargets.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = Array.from(document.querySelectorAll<HTMLElement>(".iron-home [data-home-parallax]"));
    let queued = false;
    const update = () => {
      queued = false;
      const enabled = !reducedMotion.matches && window.innerWidth > 680;
      scenes.forEach((scene) => {
        const rect = scene.getBoundingClientRect();
        const offset = enabled ? Math.max(-7, Math.min(7, (window.innerHeight / 2 - rect.top - rect.height / 2) * 0.016)) : 0;
        scene.style.setProperty("--home-parallax-offset", `${offset.toFixed(2)}px`);
      });
    };
    const schedule = () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);
    update();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, []);

  const handleQuoteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <>
      <PublicHeader />
      <div className="public-layout-main iron-home-shell" style={{ paddingTop: "7rem" }}>
        <main className="iron-home" data-testid="home-content">
          <section className="home-hero" aria-labelledby="home-title">
            <div className="home-hero-inner">
              <div className="home-hero-copy" data-home-reveal>
                <p className="home-eyebrow">Florida ironwork · designed for your home</p>
                <h1 id="home-title">A stronger welcome.<br /><em>Made of iron.</em></h1>
                <p className="home-hero-intro">Custom gates, entry doors, fencing, railings and stairs—designed, fabricated and installed by one Clearwater team.</p>
                <div className="home-hero-actions">
                  <a className="home-primary-link" href="#estimate">Request a free estimate <ArrowUpRight aria-hidden="true" /></a>
                  <Link className="home-text-link" href="/virtual-showroom">Explore the virtual showroom <ArrowRight aria-hidden="true" /></Link>
                </div>
                <div className="home-hero-footnote">
                  <span className="home-coordinate">27°57′N / 82°48′W</span>
                  <span>Built for Florida homes and the people who build them.</span>
                </div>
              </div>
              <div className="home-hero-visual" data-home-reveal data-home-parallax>
                <video ref={heroVideoRef} src="/__mockup/videos/home-hero-reel.mp4" poster="/__mockup/images/showroom-gate-gallery-example.webp" autoPlay={heroAutoplayEnabled} muted loop playsInline preload="metadata" aria-label="Iron Transformation custom ironwork and gate fabrication" width={1024} height={576} />
                <div className="home-hero-caption"><span>Iron, made personal.</span><span>01 / 05</span></div>
              </div>
            </div>
            <div className="home-marquee" aria-label="Custom ironwork in Clearwater, Florida">
              <span>Designed with purpose</span><i aria-hidden="true" /><span>Fabricated by hand</span><i aria-hidden="true" /><span>Installed to last</span><i aria-hidden="true" />
            </div>
          </section>

          <section id="estimate" className="home-estimate-wrap" aria-labelledby="estimate-title" data-home-reveal>
            <form className="home-estimate-card" onSubmit={handleQuoteSubmit} data-testid="form-home-quick-quote">
              {submitted ? (
                <div className="home-quote-success" role="status">
                  <span className="home-success-icon"><Check aria-hidden="true" /></span>
                  <div>
                    <p className="home-eyebrow">Thank you</p>
                    <h2 id="estimate-title">Your project starts here.</h2>
                    <p>This is a visual preview. Your information has not been sent or saved.</p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => setSubmitted(false)}>Start another request</Button>
                </div>
              ) : (
                <>
                  <div className="home-estimate-heading">
                    <div><p className="home-eyebrow">Start a conversation</p><h2 id="estimate-title">Tell us what you’re imagining.</h2></div>
                    <p>Two essentials. Everything else can wait.</p>
                  </div>
                  <div className="home-estimate-fields">
                    <label className="home-field">
                      <span>Your name <b aria-hidden="true">*</b></span>
                      <Input name="name" required minLength={2} maxLength={160} autoComplete="name" placeholder="Name" />
                    </label>
                    <label className="home-field">
                      <span>Phone or email <b aria-hidden="true">*</b></span>
                      <Input name="contact" required maxLength={160} autoComplete="off" placeholder="Where can we reach you?" />
                      <small>One contact detail is all we need to get started.</small>
                    </label>
                    <label className="home-field home-project-field">
                      <span>What are you planning? <small>(optional)</small></span>
                      <Select value={project} onValueChange={(value) => setProject(value as ProjectType)}>
                        <SelectTrigger aria-label="Project type"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Gate">Custom gate</SelectItem>
                          <SelectItem value="Entry door">Iron entry door</SelectItem>
                          <SelectItem value="Fencing">Fencing</SelectItem>
                          <SelectItem value="Railing">Railing</SelectItem>
                          <SelectItem value="Staircase">Staircase</SelectItem>
                          <SelectItem value="Other">Something else</SelectItem>
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="home-field home-details-field">
                      <span>A few project details <small>(optional)</small></span>
                      <textarea name="details" rows={2} placeholder="Share a little about the space, style, or timing." />
                    </label>
                    <div className="home-estimate-submit">
                      <Button type="submit" size="lg">Request my estimate <ArrowUpRight aria-hidden="true" /></Button>
                      <p>No commitment. We’ll review your project and help you plan the next step.</p>
                    </div>
                  </div>
                </>
              )}
            </form>
          </section>

          <section className="home-intro-section home-wrap" data-home-reveal>
            <div className="home-intro-mark">IT<span>—</span>01</div>
            <div>
              <p className="home-eyebrow">More than a first impression</p>
              <h2>Ironwork that feels<br /><em>like it belongs.</em></h2>
            </div>
            <p>From a statement-making entrance to the quiet lines of a stair railing, our work brings thoughtful design and lasting craft to the details of your property.</p>
          </section>

          <section className="home-services-section" aria-labelledby="services-title">
            <div className="home-wrap">
              <div className="home-section-heading" data-home-reveal>
                <div><p className="home-eyebrow">Browse the live showroom collection</p><h2 id="services-title">Start with a pin.<br /><em>Find your direction.</em></h2></div>
                <p>These cards use the visible pins and room images currently published in the virtual showroom.</p>
              </div>
              <div className="home-pin-filter-row">
                <div className="home-pin-filters" role="group" aria-label="Filter showroom pins by category">
                  {pinCategoryFilters.map((category) => (
                    <Button
                      key={category}
                      type="button"
                      size="sm"
                      variant={activePinCategory === category ? "default" : "outline"}
                      aria-pressed={activePinCategory === category}
                      onClick={() => setActivePinCategory(category)}
                    >
                      {category}
                    </Button>
                  ))}
                </div>
                <span className="home-pin-count">{visiblePinCards.length} of {showroomPinCards.length} pins</span>
              </div>
              <div className="home-pin-grid">
                {visiblePinCards.map((pin) => (
                  <Link href="/virtual-showroom" className="home-pin-card" key={pin.id} data-home-reveal>
                    <div className="home-pin-image">
                      <img src={pin.image} alt={pin.alt} loading={pin.number <= 8 ? "eager" : "lazy"} decoding="async" style={{ objectPosition: pin.imagePosition }} />
                      <span>{String(pin.number).padStart(2, "0")}</span>
                    </div>
                    <div className="home-pin-copy">
                      <p className="home-card-eyebrow">{pin.category} <i /> {pin.room}</p>
                      <h3>{pin.title}</h3>
                      <span className="home-pin-link">Explore in showroom <ArrowUpRight aria-hidden="true" /></span>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="home-services-bottom"><span>Current public showroom pins</span><Link href="/virtual-showroom">Open the full showroom <ArrowRight aria-hidden="true" /></Link></div>
            </div>
          </section>

          <section className="home-process-section home-wrap" aria-labelledby="process-title">
            <div className="home-process-image" data-home-reveal data-home-parallax>
              <img src="/__mockup/images/showroom-stair-railings-oct-2026.webp" alt="Custom stair railings and ironwork displayed in the Iron Transformation showroom" loading="eager" decoding="async" />
              <span>Made by hand in Clearwater</span>
            </div>
            <div className="home-process-copy" data-home-reveal>
              <p className="home-eyebrow">From first thought to final fit</p>
              <h2 id="process-title">A considered process.<br /><em>A piece that’s yours.</em></h2>
              <p className="home-process-intro">A clear, collaborative path makes custom work feel simple.</p>
              <ol>
                <li><span>01</span><div><strong>Tell us what you have in mind</strong><p>A name and one way to reach you is all we need to begin.</p></div></li>
                <li><span>02</span><div><strong>Shape the details together</strong><p>We’ll talk through your space, style, dimensions and options.</p></div></li>
                <li><span>03</span><div><strong>Made for your space</strong><p>Our team fabricates your piece and coordinates installation.</p></div></li>
              </ol>
              <a className="home-inline-link" href="#estimate">Start with an estimate <ArrowUpRight aria-hidden="true" /></a>
            </div>
          </section>

          <section className="home-showroom-section">
            <div className="home-wrap home-showroom-card" data-home-reveal>
              <img src="/__mockup/images/showroom-clean.png" alt="A look inside the Iron Transformation virtual showroom" loading="eager" decoding="async" />
              <div><p className="home-eyebrow">A little inspiration goes a long way</p><h2>Not sure where to start?<br /><em>Take a closer look.</em></h2><p>Browse a range of custom styles and details, then bring the ideas you love to your project.</p><Link href="/virtual-showroom">Visit the virtual showroom <ArrowUpRight aria-hidden="true" /></Link></div>
            </div>
          </section>

          <section className="home-testimonials-section" aria-labelledby="home-proof-title" data-home-reveal>
            <div className="home-wrap">
              <div className="home-testimonials-heading"><p className="home-eyebrow">Made for the way you live</p><h2 id="home-proof-title">Custom ironwork,<br /><em>made around your home.</em></h2></div>
              <div className="home-testimonial-grid home-proof-grid">
                <article className="home-testimonial home-proof-item"><p className="home-eyebrow">01 / Design</p><h3>Shaped around your architecture</h3><p>Each piece starts with your home, your space, and the look you want.</p></article>
                <article className="home-testimonial home-proof-item"><p className="home-eyebrow">02 / Fabrication</p><h3>Made by hand in Clearwater</h3><p>A local team carries the work from the first idea through fabrication.</p></article>
                <article className="home-testimonial home-proof-item"><p className="home-eyebrow">03 / Installation</p><h3>Planned for a lasting fit</h3><p>Measurements, materials, and installation details stay connected.</p></article>
              </div>
            </div>
          </section>

          <section className="home-closing-section">
            <div className="home-wrap home-closing-inner" data-home-reveal>
              <div><p className="home-eyebrow">Your idea, made in iron</p><h2>Let’s make the<br /><em>entrance yours.</em></h2><p>Tell us what you’re imagining. We’ll help you find the right next step.</p></div>
              <a className="home-closing-cta" href="#estimate">Request a free estimate <ArrowUpRight aria-hidden="true" /></a>
            </div>
          </section>

          <section className="home-map-section" aria-labelledby="map-title">
            <div className="home-wrap">
              <div className="home-map-heading" data-home-reveal>
                <div><p className="home-eyebrow">Made here. Installed nearby.</p><h2 id="map-title">Our work has a place<br /><em>in your neighborhood.</em></h2><p>Explore the Tampa Bay area covered by our completed projects.</p></div>
                <div className="home-map-key"><span className="home-map-key-dot" /> Published project areas <strong>26 projects</strong></div>
              </div>
              <div className="home-map-layout" data-home-reveal>
                <div className="home-map-graphic" role="img" aria-label="Map overview of 26 published completed projects in Tampa Bay and St. Petersburg">
                  <svg className="home-map-lines" viewBox="0 0 760 460" preserveAspectRatio="none" aria-hidden="true">
                    <path className="map-water" d="M0 42 C110 66 66 146 120 192 C151 220 112 277 154 315 C186 346 170 408 220 460 L0 460Z" />
                    <path className="map-water" d="M760 0 C688 38 725 94 655 126 C601 151 673 208 621 249 C582 280 632 321 583 357 C547 385 596 428 548 460 L760 460Z" />
                    <path className="map-road" d="M74 93 C184 111 202 77 308 95 S463 135 683 84" />
                    <path className="map-road" d="M112 385 C205 322 249 291 332 278 S489 236 692 278" />
                    <path className="map-road" d="M282 38 C306 107 326 146 341 212 S373 323 431 423" />
                    <path className="map-road map-road-major" d="M165 192 C242 195 288 215 356 235 S490 282 623 368" />
                    <path className="map-road" d="M221 342 C300 338 387 365 479 403" />
                    <path className="map-road" d="M437 53 C447 111 457 165 482 204 S551 287 570 352" />
                    <path className="map-road" d="M69 251 C165 256 219 251 292 260" />
                    <path className="map-road" d="M522 131 C562 141 610 156 701 190" />
                    <path className="map-road" d="M198 127 C230 154 251 169 299 177" />
                    <path className="map-road" d="M352 313 C414 301 483 302 540 325" />
                    <path className="map-neighborhood" d="M170 68 L258 54 L281 106 L213 135 L163 115Z M325 69 L407 49 L430 102 L373 132 L310 111Z M492 70 L582 55 L609 107 L540 139 L475 117Z" />
                    <path className="map-neighborhood" d="M245 292 L316 274 L349 328 L284 363 L224 342Z M401 174 L463 158 L493 209 L439 236 L391 213Z M505 315 L573 289 L606 339 L551 369 L492 352Z" />
                    <g className="atlas-map-labels"><text x="88" y="329">ST. PETERSBURG</text><text x="490" y="238">TAMPA BAY</text><text className="atlas-water-label" x="30" y="405">GULF OF MEXICO</text></g>
                  </svg>
                  {locations.map((location) => (
                    <div key={location.name} className="home-map-pin home-map-pin-featured" style={{ left: location.x, top: location.y }}>
                      <span className="home-pin-marker"><MapPin aria-hidden="true" /></span>
                      <span className="home-pin-label">{location.name}<small>{location.count} completed</small></span>
                    </div>
                  ))}
                  <div className="home-map-scale"><span />TAMPA BAY · FLORIDA</div>
                  <div className="home-map-north">N <span>↑</span></div>
                </div>
              </div>
              <p className="home-map-footnote">Project locations are shown by their published service area, not a customer’s exact address.</p>
            </div>
          </section>

          <section className="home-real-work-section" id="recent-work" aria-labelledby="home-real-work-title">
            <div className="home-wrap">
              <div className="home-real-work-heading" data-home-reveal>
                <div>
                  <p className="home-eyebrow">Completed installations</p>
                  <h2 id="home-real-work-title">Real work, from<br /><em>real properties.</em></h2>
                  <p>Recent completed projects from the Iron Transformation portfolio.</p>
                </div>
                <Link href="/portfolio" className="home-real-work-all">View all completed work <ArrowUpRight aria-hidden="true" /></Link>
              </div>
              <div className="home-real-work-grid">
                {workCards.map((work, index) => (
                  <Link href={work.href} className="home-real-work-card" key={work.id} data-home-reveal>
                    <div className="home-real-work-image">
                      <img src={work.image} alt={work.alt} loading={index < 3 ? "eager" : "lazy"} decoding="async" />
                      <span>0{index + 1}</span>
                    </div>
                    <div className="home-real-work-copy">
                      <p>{work.type} <i /> {work.place}</p>
                      <h3>{work.title}</h3>
                      <span>View project <ArrowUpRight aria-hidden="true" /></span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          <footer className="home-footer">
            <div className="home-wrap home-footer-inner">
              <Link href="/" aria-label="Iron Transformation home"><img src="/__mockup/images/logo.png" alt="Iron Transformation" width={1913} height={896} loading="lazy" /></Link>
              <p>Custom ironwork, thoughtfully made.<br />Clearwater, Florida</p>
              <nav aria-label="Footer navigation"><Link href="/gates">Gates</Link><Link href="/portfolio">Projects</Link><Link href="/contact">Contact</Link><Link href="/virtual-showroom">Showroom</Link></nav>
              <span>© Iron Transformation</span>
            </div>
          </footer>
        </main>
      </div>
    </>
  );
}

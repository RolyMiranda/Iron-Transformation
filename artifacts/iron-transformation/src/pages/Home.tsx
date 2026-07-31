import { Link } from "wouter";
import { ArrowRight, ArrowUpRight, ShieldCheck, Hammer, Ruler, Star, MapPin, Phone, Clock, CheckCircle2, ChevronRight } from "lucide-react";
import { useGetFeaturedProducts } from "@workspace/api-client-react";
import { useSEO } from "@/hooks/useSEO";

const railingImg = "/images/railing-exterior-aluminum.jpg";
const outdoorRailingImg = "/images/railing-exterior-aluminum.jpg";
const project1 = "/images/railing-interior-01.jpg";
const project2 = "/images/railing-staircase-01.jpg";
const project3 = "/images/railing-ornamental-01.jpg";
const project4 = "/images/gate-entrance-01.jpg";
const project5 = "/images/railing-detail-01.jpg";

const SERVICES = [
  {
    slug: "railings",
    title: "Custom Iron Railings",
    short: "Interior & Exterior",
    description:
      "Hand-forged stair, balcony, and deck railings built to code. Modern horizontal, classic spiral, ornamental scroll—fabricated to your exact specs.",
    keywords: "iron railings Tampa Bay",
    img: outdoorRailingImg,
    href: "/catalog?category=railings",
  },
  {
    slug: "gates",
    title: "Iron Security Gates",
    short: "Driveway & Pedestrian",
    description:
      "Single and double driveway gates, courtyard entries, and pedestrian security gates. Manual or automatic operators available.",
    keywords: "iron gates Tampa FL",
    img: project1,
    href: "/catalog?category=gates",
  },
  {
    slug: "doors",
    title: "Iron Entry Doors",
    short: "Single & Double",
    description:
      "Custom wrought iron front doors with clear or decorative glass. Add instant curb appeal and lasting security to any home or business.",
    keywords: "wrought iron doors Florida",
    img: project2,
    href: "/catalog?category=doors",
  },
  {
    slug: "fences",
    title: "Iron Fences & Enclosures",
    short: "Residential & Commercial",
    description:
      "Ornamental iron fencing for pool enclosures, property lines, commercial perimeters, and garden borders. Powder-coated for Florida's climate.",
    keywords: "iron fence Hillsborough County",
    img: project3,
    href: "/catalog?category=fences",
  },
  {
    slug: "ornamental",
    title: "Ornamental Metalwork",
    short: "Decorative & Architectural",
    description:
      "Window guards, wine racks, wall art, wine cellars, fireplace surrounds, and fully custom architectural elements — anything iron can become.",
    keywords: "ornamental ironwork Tampa",
    img: project4,
    href: "/catalog?category=ornamental",
  },
];

const STATS = [
  { value: "500+", label: "Projects Completed" },
  { value: "15+", label: "Years in Tampa Bay" },
  { value: "4.9★", label: "Average Rating" },
  { value: "100%", label: "Custom-Fabricated" },
];

const PROCESS = [
  {
    step: "01",
    title: "Free Consultation",
    desc: "We visit your property, take measurements, and listen to your vision. No obligations, no pressure.",
  },
  {
    step: "02",
    title: "Custom Design",
    desc: "Our team draws up your piece—style, dimensions, finish options—and sends you a detailed quote.",
  },
  {
    step: "03",
    title: "Master Fabrication",
    desc: "Every weld, scroll, and finish is done by hand in our Tampa Bay studio. Typical lead time: 2–4 weeks.",
  },
  {
    step: "04",
    title: "Professional Install",
    desc: "Our crew installs, levels, and inspects everything on-site. We don't leave until it's perfect.",
  },
];

const TESTIMONIALS = [
  {
    name: "Roberto Méndez",
    location: "Tampa, FL",
    rating: 5,
    text: "Iron Transformation built a stunning driveway gate for our home in South Tampa. The craftsmanship is incredible—neighbors stop to ask about it every week. Professional from quote to install.",
    project: "Custom Driveway Gate",
  },
  {
    name: "Patricia Walsh",
    location: "Clearwater, FL",
    rating: 5,
    text: "We needed custom railings for a commercial property and they delivered beyond expectations. On time, on budget, and the powder coat finish still looks brand new two years later.",
    project: "Commercial Railing Project",
  },
  {
    name: "James & Sandra Torres",
    location: "Wesley Chapel, FL",
    rating: 5,
    text: "Our iron front door is the best investment we've made in this house. The detail work on the scrolls is hand-forged—you can tell the difference immediately. Worth every penny.",
    project: "Double Iron Entry Door",
  },
];

const SERVICE_AREAS = [
  "Tampa", "St. Petersburg", "Clearwater", "Brandon",
  "Wesley Chapel", "Sarasota", "Lakeland", "New Port Richey",
  "Riverview", "Lutz", "Land O'Lakes", "Sun City Center",
];

export default function Home() {
  useSEO({
    title: "Custom Iron Railings, Gates & Doors in Tampa Bay",
    description:
      "Tampa Bay's premier custom iron fabrication studio. Hand-forged railings, security gates, iron entry doors, fences & ornamental metalwork. Licensed & insured. Free estimates – call today.",
    canonical: "https://irontransformation.com/",
  });

  const { data: featuredProducts, isLoading } = useGetFeaturedProducts();

  return (
    <div className="w-full">

      {/* ── Hero ── */}
      <section className="relative min-h-[90vh] flex items-center pt-20 overflow-hidden bg-background">
        <div className="absolute inset-0 pointer-events-none opacity-20 mix-blend-overlay bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MDAiIGhlaWdodD0iNDAwIj48ZmlsdGVyIGlkPSJuIj48ZmVUdXJidWxlbmNlIHR5cGU9ImZyYWN0YWxOb2lzZSIgYmFzZUZyZXF1ZW5jeT0iMC44IiBudW1PY3RhdmVzPSIzIiBzdGl0Y2hUaWxlcz0ic3RpdGNoIi8+PC9maWx0ZXI+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsdGVyPSJ1cmwoI24pIi8+PC9zdmc+')]" />
        <div className="absolute top-1/4 -right-1/4 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[150px] pointer-events-none" />

        <div className="container mx-auto px-6 md:px-12 relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 px-4 py-2 border border-primary/30 bg-primary/5 text-primary uppercase tracking-widest text-xs font-bold mb-8">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              Tampa Bay's Premier Forge
            </div>
            <h1 className="text-6xl md:text-7xl lg:text-8xl font-display font-bold leading-[0.9] uppercase tracking-tighter mb-8">
              Forged In <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-400">Fire.</span>
              <br /> Built For <br /> Generations.
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground font-sans font-light mb-10 max-w-xl">
              Tampa Bay's master craftsmen transforming raw iron into custom railings, gates, iron doors & ornamental metalwork. Licensed, insured, and built to last.
            </p>
            <div className="flex flex-col sm:flex-row gap-6">
              <Link href="/quote" className="inline-flex">
                <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-14 px-8 text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground border border-primary relative group overflow-hidden w-full">
                  <span className="relative z-10">Get a Free Quote</span>
                  <div className="absolute inset-0 bg-white/20 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0" />
                </div>
              </Link>
              <Link href="/portfolio" className="inline-flex">
                <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-14 px-8 text-sm font-bold border border-border hover:bg-secondary relative group overflow-hidden w-full text-foreground">
                  <span className="relative z-10 flex items-center gap-2">View Our Work <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
                </div>
              </Link>
            </div>
            {/* Trust signals */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-xs text-muted-foreground uppercase tracking-widest">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Licensed & Insured</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Free On-Site Estimate</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-primary" /> Florida-Based Studio</span>
            </div>
          </div>

          <div className="relative h-[600px] w-full hidden lg:block">
            <div className="absolute inset-0 bg-secondary/20" />
            <img
              src={railingImg}
              alt="Custom iron staircase railing fabricated in Tampa Bay"
              className="absolute inset-0 w-full h-full object-cover grayscale-[30%] contrast-[1.2] brightness-90 hover:grayscale-0 transition-all duration-700"
            />
            <div className="absolute -top-4 -left-4 w-16 h-16 border-t-4 border-l-4 border-primary" />
            <div className="absolute -bottom-4 -right-4 w-16 h-16 border-b-4 border-r-4 border-primary" />
          </div>
        </div>
      </section>

      {/* ── Stats Bar ── */}
      <section className="bg-primary py-6 border-y border-primary/50" aria-label="Company statistics">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0 md:divide-x md:divide-primary-foreground/20">
            {STATS.map((s) => (
              <div key={s.label} className="flex flex-col items-center text-center py-2">
                <span className="text-3xl font-display font-bold text-primary-foreground leading-none">{s.value}</span>
                <span className="text-xs uppercase tracking-widest text-primary-foreground/70 mt-1 font-medium">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Philosophy / Differentiators ── */}
      <section className="py-32 bg-card border-b border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
            <div className="col-span-1">
              <h2 className="text-4xl md:text-5xl font-display font-bold uppercase mb-6 tracking-tight">
                The <br />Ironwork<br /><span className="text-primary">Difference</span>
              </h2>
              <p className="text-muted-foreground text-lg">
                We don't assemble parts. We fabricate from raw steel in our Tampa Bay studio — pushing the limits of architectural metalwork.
              </p>
            </div>
            <div className="col-span-1 md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-10">
              {[
                { icon: Hammer, title: "Master Fabrication", desc: "Every piece is cut, welded, and finished by master craftsmen in our Tampa Bay studio. No shortcuts, no outsourcing." },
                { icon: Ruler, title: "Architectural Precision", desc: "Engineered to exact specifications. We collaborate directly with architects, builders, and contractors." },
                { icon: ShieldCheck, title: "Generational Durability", desc: "Industrial powder coating and galvanization engineered to stand against Florida's heat, humidity, and salt air." },
                { icon: CheckCircle2, title: "Licensed & Insured", desc: "Fully licensed general contractor in the state of Florida. Every installation is permitted, inspected, and guaranteed." },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="space-y-4">
                  <div className="w-12 h-12 bg-secondary flex items-center justify-center text-primary">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-display font-bold uppercase tracking-wide">{title}</h3>
                  <p className="text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Services ── */}
      <section className="py-32 bg-background" id="services" aria-labelledby="services-heading">
        <div className="container mx-auto px-6 md:px-12">
          <div className="mb-16 max-w-2xl">
            <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">What We Build</div>
            <h2 id="services-heading" className="text-5xl md:text-6xl font-display font-bold uppercase tracking-tighter mb-6">
              Custom Iron<br /><span className="text-primary">Fabrication</span><br />Services
            </h2>
            <p className="text-muted-foreground text-lg">
              From a single stair railing to a full commercial perimeter fence — every project starts with raw steel and ends with something built to last generations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((svc, i) => (
              <Link key={svc.slug} href={svc.href} className={`group relative overflow-hidden border border-border bg-card flex flex-col ${i === 0 ? "md:col-span-2 lg:col-span-1" : ""}`}>
                <div className="relative h-56 overflow-hidden">
                  <img
                    src={svc.img}
                    alt={`${svc.title} – ${svc.keywords}`}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 grayscale-[20%] group-hover:grayscale-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                  <div className="absolute top-4 left-4 px-3 py-1 border border-primary/40 bg-primary/10 text-primary text-xs font-bold uppercase tracking-widest">
                    {svc.short}
                  </div>
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <h3 className="text-xl font-display font-bold uppercase tracking-tight mb-3 group-hover:text-primary transition-colors">
                    {svc.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed flex-1">{svc.description}</p>
                  <div className="mt-5 flex items-center gap-2 text-xs text-primary font-bold uppercase tracking-widest group-hover:gap-3 transition-all">
                    See Examples <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Featured Work ── */}
      <section className="py-32 bg-card border-y border-border relative overflow-hidden">
        <div className="container mx-auto px-6 md:px-12 relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
            <div>
              <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">From Our Studio</div>
              <h2 className="text-5xl font-display font-bold uppercase tracking-tighter">Signature<br />Pieces</h2>
            </div>
            <Link href="/catalog" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              Explore Full Catalog <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {isLoading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="aspect-[4/5] bg-secondary animate-pulse" />
              ))
            ) : featuredProducts?.length ? (
              featuredProducts.slice(0, 3).map((product) => (
                <Link key={product.id} href={`/catalog/${product.id}`} className="group block relative overflow-hidden bg-secondary aspect-[4/5] border border-border">
                  {product.imageUrls?.[0] && (
                    <img
                      src={product.imageUrls[0]}
                      alt={`${product.name} – Custom iron fabrication Tampa Bay`}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-80 group-hover:opacity-100 grayscale-[20%] group-hover:grayscale-0"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent opacity-80" />
                  <div className="absolute bottom-0 left-0 w-full p-8 translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                    <div className="text-primary text-xs font-bold uppercase tracking-widest mb-3">{product.category}</div>
                    <h3 className="text-2xl font-display font-bold uppercase tracking-tight mb-2">{product.name}</h3>
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-500 delay-100 flex items-center gap-2 text-sm text-muted-foreground mt-4 uppercase tracking-wider">
                      View Details <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <>
                {[
                  { img: outdoorRailingImg, cat: "Railings", name: "Modern Horizontal Railing", alt: "Custom modern horizontal iron railing Tampa Bay" },
                  { img: project1, cat: "Gates", name: "Heavy Driveway Gate", alt: "Custom iron driveway security gate Tampa FL" },
                  { img: project2, cat: "Doors", name: "Classic Iron Entry", alt: "Wrought iron entry door Tampa Bay Florida" },
                ].map(({ img, cat, name, alt }) => (
                  <Link key={name} href="/catalog" className="group block relative overflow-hidden bg-card aspect-[4/5] border border-border">
                    <img src={img} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-80 group-hover:opacity-100 grayscale-[20%] group-hover:grayscale-0" alt={alt} />
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent opacity-80" />
                    <div className="absolute bottom-0 left-0 w-full p-8 translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                      <div className="text-primary text-xs font-bold uppercase tracking-widest mb-3">{cat}</div>
                      <h3 className="text-2xl font-display font-bold uppercase tracking-tight">{name}</h3>
                    </div>
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      {/* ── Our Process ── */}
      <section className="py-32 bg-background" aria-labelledby="process-heading">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">How It Works</div>
              <h2 id="process-heading" className="text-5xl md:text-6xl font-display font-bold uppercase tracking-tighter mb-6">
                From Vision<br />to <span className="text-primary">Iron</span>
              </h2>
              <p className="text-muted-foreground text-lg mb-10">
                A simple, transparent process designed around your schedule. No surprises — just masterwork delivered on time.
              </p>
              <Link href="/quote" className="inline-flex">
                <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-14 px-8 text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground group relative overflow-hidden">
                  <span className="relative z-10 flex items-center gap-2">Start with a Free Quote <ArrowRight className="w-4 h-4" /></span>
                  <div className="absolute inset-0 bg-white/20 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0" />
                </div>
              </Link>
            </div>
            <div className="space-y-0 divide-y divide-border border border-border">
              {PROCESS.map((step) => (
                <div key={step.step} className="flex gap-6 p-8 hover:bg-card transition-colors group">
                  <div className="text-4xl font-display font-bold text-primary/20 group-hover:text-primary/40 transition-colors leading-none pt-1 tabular-nums w-12 shrink-0">
                    {step.step}
                  </div>
                  <div>
                    <h3 className="text-lg font-display font-bold uppercase tracking-wide mb-2">{step.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="py-32 bg-card border-y border-border" aria-labelledby="reviews-heading">
        <div className="container mx-auto px-6 md:px-12">
          <div className="text-center mb-16">
            <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">Client Reviews</div>
            <h2 id="reviews-heading" className="text-5xl font-display font-bold uppercase tracking-tighter">
              What Tampa Bay<br />Homeowners Say
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="p-8 border border-border bg-background flex flex-col gap-5">
                <div className="flex gap-1">
                  {[...Array(t.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-primary text-primary" />
                  ))}
                </div>
                <blockquote className="text-muted-foreground leading-relaxed flex-1">"{t.text}"</blockquote>
                <div className="pt-4 border-t border-border">
                  <div className="font-display font-bold uppercase tracking-wide">{t.name}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3" /> {t.location} · {t.project}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              See Our Portfolio <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Service Areas (local SEO) ── */}
      <section className="py-20 bg-background border-b border-border" aria-labelledby="areas-heading">
        <div className="container mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="text-primary text-xs font-bold uppercase tracking-widest mb-4">Where We Work</div>
              <h2 id="areas-heading" className="text-4xl md:text-5xl font-display font-bold uppercase tracking-tighter mb-4">
                Serving All of<br /><span className="text-primary">Tampa Bay</span>
              </h2>
              <p className="text-muted-foreground mb-8">
                Based in Tampa, we fabricate and install throughout Hillsborough, Pinellas, Pasco, and Sarasota counties. If you're within 90 minutes of Tampa, we come to you.
              </p>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Phone className="w-4 h-4 text-primary shrink-0" />
                <span>Call for availability in your area</span>
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground mt-2">
                <Clock className="w-4 h-4 text-primary shrink-0" />
                <span>Mon–Fri 8am–5pm · Sat 9am–2pm</span>
              </div>
            </div>
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {SERVICE_AREAS.map((city) => (
                  <div key={city} className="flex items-center gap-2 px-4 py-3 border border-border bg-card text-sm">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="font-medium">{city}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-4 uppercase tracking-wide">+ surrounding areas — call to confirm</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Recent Work Gallery ── */}
      <section className="py-20 bg-card border-b border-border">
        <div className="container mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <h2 className="text-4xl font-display font-bold uppercase tracking-tighter">Recent Work<br /><span className="text-primary">from the Studio</span></h2>
            <Link href="/portfolio" className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm hover:text-white transition-colors group">
              Full Portfolio <ArrowUpRight className="w-5 h-5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { img: project3, alt: "Custom iron railing installation Tampa Bay" },
              { img: project4, alt: "Ornamental iron gate fabricated in Tampa FL" },
              { img: project5, alt: "Iron door and railing project Tampa Bay" },
              { img: outdoorRailingImg, alt: "Exterior aluminum iron railing Tampa Bay" },
            ].map(({ img, alt }, i) => (
              <div key={i} className={`relative overflow-hidden border border-border bg-secondary group ${i === 0 ? "row-span-2" : ""}`} style={{ aspectRatio: i === 0 ? "3/4" : "4/3" }}>
                <img src={img} alt={alt} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 grayscale-[15%] group-hover:grayscale-0" />
                <div className="absolute inset-0 bg-background/30 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="py-32 relative bg-background border-t border-border overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full text-center pointer-events-none opacity-5 mix-blend-overlay">
          <span className="text-[20vw] font-display font-bold uppercase tracking-tighter leading-none whitespace-nowrap">Ironwork</span>
        </div>
        <div className="container mx-auto px-6 md:px-12 relative z-10 flex flex-col items-center text-center max-w-4xl">
          <div className="w-16 h-1 bg-primary mb-10" />
          <h2 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-8 leading-tight">
            Ready to Build <br />
            <span className="text-muted-foreground">Something Permanent?</span>
          </h2>
          <p className="text-xl text-muted-foreground mb-12 max-w-2xl font-light">
            Custom iron railings, gates, doors, and fences. Fabricated in Tampa Bay, installed throughout all of South Florida. Free on-site estimates.
          </p>
          <Link href="/quote" className="inline-flex mt-4 w-full sm:w-auto">
            <div className="flex items-center justify-center rounded-none uppercase tracking-widest h-16 px-12 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground group relative overflow-hidden w-full">
              <span className="relative z-10 flex items-center gap-3">Request a Free Quote <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-2" /></span>
              <div className="absolute inset-0 bg-white/20 transform -translate-x-full group-hover:translate-x-0 transition-transform duration-300 ease-out z-0" />
            </div>
          </Link>
          <p className="text-sm text-muted-foreground mt-6">No commitment · Fast response · Serving Tampa Bay since 2010</p>
        </div>
      </section>
    </div>
  );
}

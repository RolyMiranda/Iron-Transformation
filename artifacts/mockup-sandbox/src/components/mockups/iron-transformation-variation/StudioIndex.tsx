import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Menu,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";

const palette = {
  paper: "#f2eee6",
  sand: "#e8e1d7",
  ink: "#292a26",
  gold: "#c6a664",
  rust: "#c87c3e",
  line: "#d7d0c4",
  soft: "#756f67",
};

const systemCards = [
  {
    number: "01",
    title: "Movement",
    copy: "Swing, slide, hinges, posts, latches, and motor requirements planned as one entrance.",
  },
  {
    number: "02",
    title: "Access",
    copy: "Keys, remotes, keypads, intercoms, and everyday arrival considered from the beginning.",
  },
  {
    number: "03",
    title: "Safety",
    copy: "Clearances, vehicle detection, people sensors, and safety edges planned around the site.",
  },
  {
    number: "04",
    title: "Precision",
    copy: "CNC cutting gives panels, logos, screens, and repeatable geometry a precise starting point.",
  },
];

const catalogItems = [
  { code: "Gate 0012001", name: "Quiet steel", detail: "Driveway gate / swing", image: "/__mockup/images/gate-entrance-01.jpg" },
  { code: "Gate 0012002", name: "Coastal line", detail: "Driveway gate / slide", image: "/__mockup/images/residential-driveway-gate-bronze.jpg" },
  { code: "Gate 0012003", name: "Garden screen", detail: "Pedestrian gate / custom", image: "/__mockup/images/residential-backyard-gate-cream.jpg" },
  { code: "Gate 0012004", name: "Open frame", detail: "Entry gate / automated", image: "/__mockup/images/railing-ornamental-01.jpg" },
];

const projects = [
  {
    title: "The Bay House",
    detail: "Custom driveway gate / Clearwater",
    image: "/__mockup/images/residential-driveway-gate-bronze.jpg",
  },
  {
    title: "North shore edge",
    detail: "Marine-grade railing / St. Petersburg",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
  },
];

function StudioIndex() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", project: "Gate" });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <main
      className="min-h-screen overflow-hidden"
      style={{
        backgroundColor: palette.paper,
        color: palette.ink,
        fontFamily: "'Plus Jakarta Sans', Arial, sans-serif",
      }}
    >
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside
          className="relative flex shrink-0 flex-col justify-between border-b px-5 py-5 sm:px-8 lg:sticky lg:top-0 lg:h-screen lg:w-[27%] lg:border-b-0 lg:border-r lg:px-10 lg:py-9"
          style={{ backgroundColor: palette.ink, borderColor: "#4b4942", color: palette.paper }}
        >
          <div>
            <div className="flex items-start justify-between">
              <a href="#top" className="group inline-flex items-start gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center border text-xs font-bold tracking-[0.2em]"
                  style={{ borderColor: palette.gold, color: palette.gold }}
                >
                  IT
                </span>
                <span className="pt-0.5 text-[10px] font-bold uppercase leading-4 tracking-[0.2em]">
                  Iron
                  <br />
                  Transformation
                </span>
              </a>
              <button
                type="button"
                aria-label={menuOpen ? "Close navigation" : "Open navigation"}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex h-10 w-10 items-center justify-center border lg:hidden"
                style={{ borderColor: "#4b4942", color: palette.paper }}
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>

            <nav
              className={`${menuOpen ? "flex" : "hidden"} mt-10 flex-col gap-5 border-t pt-6 lg:flex`}
              style={{ borderColor: "#4b4942" }}
            >
              {[
                ["01", "Studio", "#top"],
                ["02", "Gate models", "#catalog"],
                ["03", "The system", "#services"],
                ["04", "Selected work", "#work"],
                ["05", "Start a project", "#contact"],
              ].map(([number, label, href]) => (
                <a
                  key={label}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="group flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors"
                  style={{ color: "#aaa69b" }}
                >
                  <span style={{ color: palette.gold }}>{number}</span>
                  <span className="transition-colors group-hover:text-white">{label}</span>
                  <ArrowUpRight className="ml-auto h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                </a>
              ))}
            </nav>
          </div>

          <div className="mt-12 hidden lg:block">
            <div className="mb-6 h-px w-14" style={{ backgroundColor: palette.gold }} />
            <p className="max-w-[180px] text-[12px] leading-5" style={{ color: "#aaa69b" }}>
              Measured, fabricated, and installed in Clearwater for homes across Florida.
            </p>
            <a
              href="tel:+18137972316"
              className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]"
              style={{ color: palette.paper }}
            >
              <Phone className="h-3.5 w-3.5" style={{ color: palette.gold }} />
              +1 813 797 2316
            </a>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header
            className="flex items-center justify-between border-b px-5 py-4 sm:px-8 lg:px-12"
            style={{ borderColor: palette.line }}
          >
            <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: palette.soft }}>
              <span className="h-1.5 w-1.5" style={{ backgroundColor: palette.rust }} />
              Custom ironwork / est. 2008
            </div>
            <a
              href="#contact"
              className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] sm:inline-flex"
              style={{ color: palette.rust }}
            >
              Begin a project <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </header>

          <section id="top" className="grid border-b lg:grid-cols-[1fr_0.72fr]" style={{ borderColor: palette.line }}>
            <div className="flex flex-col justify-between px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[610px] lg:px-12 lg:py-20">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.rust }}>
                  Gates, made personal
                </div>
                <h1
                  className="mt-8 max-w-[680px] text-[clamp(3.7rem,8vw,7.7rem)] leading-[0.83] tracking-[-0.075em]"
                  style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400 }}
                >
                  A gate worth
                  <br />
                  <em style={{ color: palette.rust }}>remembering.</em>
                </h1>
                <p className="mt-9 max-w-[420px] text-sm leading-6" style={{ color: palette.soft }}>
                  Choose a direction, then let us measure, finish, and engineer it around your property.
                </p>
              </div>

              <div className="mt-14 flex flex-wrap items-center gap-7">
                <a
                  href="#contact"
                  className="inline-flex items-center gap-3 px-5 py-4 text-[10px] font-bold uppercase tracking-[0.16em]"
                  style={{ backgroundColor: palette.ink, color: palette.paper }}
                >
                  Tell us what you&apos;re building <ArrowRight className="h-4 w-4" style={{ color: palette.gold }} />
                </a>
                <a href="#work" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: palette.rust }}>
                  View the work <ArrowDownSmall />
                </a>
              </div>
            </div>

            <div className="relative min-h-[390px] overflow-hidden lg:min-h-0">
              <img src="/__mockup/images/gate-entrance-01.jpg" alt="Custom iron gate at a Florida residence" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-5 text-white sm:p-8">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: "#e5a05e" }}>Featured build / 01</div>
                  <div className="mt-2 text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>Snell Isle entry</div>
                </div>
                <span className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: "#e4ded4" }}>Clearwater, FL</span>
              </div>
            </div>
          </section>

             <section id="services" className="border-b px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14" style={{ borderColor: palette.line, backgroundColor: palette.sand }}>
             <div className="flex flex-col justify-between gap-8 border-b pb-8 sm:flex-row sm:items-end" style={{ borderColor: "#cfc6b9" }}>
               <div>
                 <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.rust }}>Gate systems</div>
                 <h2 className="mt-4 text-4xl tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400 }}>
                   More than a gate.
                   <br />
                   <em style={{ color: palette.rust }}>A complete system.</em>
                 </h2>
               </div>
               <p className="max-w-[280px] text-sm leading-6" style={{ color: palette.soft }}>
                 The opening, movement, access, and finish are resolved together so the entrance works as well as it looks.
               </p>
             </div>

              <div className="mt-6 grid gap-px bg-[#cfc6b9] sm:grid-cols-2">
               {systemCards.map((card) => (
                  <article key={card.title} className="min-h-[160px] bg-[#f2eee6] p-5 sm:min-h-[180px] sm:p-6">
                   <div className="flex items-start justify-between">
                     <span className="text-[10px] font-bold tracking-[0.14em]" style={{ color: palette.rust }}>{card.number}</span>
                     <span className="h-2 w-2 rounded-full" style={{ backgroundColor: palette.gold }} />
                   </div>
                    <h3 className="mt-7 text-2xl tracking-[-0.04em]" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>{card.title}</h3>
                   <p className="mt-3 max-w-sm text-[12px] leading-5" style={{ color: palette.soft }}>{card.copy}</p>
                 </article>
               ))}
             </div>
             <div className="mt-7 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "#cfc6b9" }}>
               <p className="max-w-md text-[11px] leading-5" style={{ color: palette.soft }}>
                 Final configuration depends on the opening, weight, power, clearances, and conditions at the property.
               </p>
               <a href="#contact" className="inline-flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: palette.rust }}>
                 Discuss your entrance <ArrowRight className="h-3.5 w-3.5" />
               </a>
             </div>
           </section>

           <section id="catalog" className="border-b px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14" style={{ borderColor: "#4b4942", backgroundColor: palette.ink, color: palette.paper }}>
             <div className="flex flex-col justify-between gap-5 border-b pb-6 sm:flex-row sm:items-end" style={{ borderColor: "#4b4942" }}>
               <div>
                 <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.gold }}>Design catalog</div>
                 <h2 className="mt-4 text-4xl tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400 }}>
                   Start with a
                   <br />
                   <em style={{ color: palette.gold }}>clear direction.</em>
                 </h2>
               </div>
               <p className="max-w-[280px] text-sm leading-6" style={{ color: "#aaa69b" }}>
                 Every model has a code. We adapt the dimensions, finish, and automation to your property.
               </p>
             </div>
             <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
               {catalogItems.map((item) => (
                 <a key={item.code} href="#contact" className="group overflow-hidden border transition-transform duration-300 hover:-translate-y-1" style={{ borderColor: "#4b4942", backgroundColor: "#34352f" }}>
                   <div className="relative aspect-[4/3] overflow-hidden bg-[#f2eee6]">
                     <img src={item.image} alt={item.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                     <span className="absolute left-3 top-3 bg-[#f2eee6] px-2 py-1 font-mono text-[9px] font-bold tracking-[0.1em]" style={{ color: palette.ink }}>{item.code}</span>
                   </div>
                   <div className="p-4">
                     <div className="text-[9px] font-bold uppercase tracking-[0.16em]" style={{ color: palette.gold }}>{item.detail}</div>
                     <h3 className="mt-2 text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>{item.name}</h3>
                     <div className="mt-4 inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em]" style={{ color: "#e5a05e" }}>Quote this design <ArrowRight className="h-3.5 w-3.5" /></div>
                   </div>
                 </a>
               ))}
             </div>
           </section>

           <section id="work" className="border-b px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14" style={{ borderColor: "#4b4942", backgroundColor: palette.ink, color: palette.paper }}>
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.gold }}>Selected work</div>
                <h2 className="mt-4 text-4xl tracking-[-0.06em] sm:text-5xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400 }}>
                  Made for the
                  <br />
                  <em style={{ color: palette.gold }}>way you live.</em>
                </h2>
              </div>
              <a href="#contact" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: "#e5a05e" }}>See all projects <ArrowUpRight className="h-4 w-4" /></a>
            </div>
            <div className="mt-10 grid gap-3 md:grid-cols-[1.25fr_0.75fr]">
              {projects.map((project, index) => (
                <article key={project.title} className={`group relative overflow-hidden ${index === 0 ? "min-h-[420px]" : "min-h-[320px] md:mt-16"}`}>
                  <img src={project.image} alt={project.title} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-5 sm:p-7">
                    <div>
                      <h3 className="text-3xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>{project.title}</h3>
                      <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: "#d5cec2" }}>{project.detail}</p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center border" style={{ borderColor: "#d5cec2" }}><ArrowUpRight className="h-4 w-4" /></span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section id="contact" className="grid border-b lg:grid-cols-[1fr_0.8fr]" style={{ borderColor: palette.line }}>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: palette.rust }}>Start a project</div>
              <h2 className="mt-5 max-w-[620px] text-5xl leading-[0.9] tracking-[-0.06em] sm:text-6xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontWeight: 400 }}>
                Bring us the
                <br />
                <em style={{ color: palette.rust }}>opening.</em>
              </h2>
              <p className="mt-7 max-w-[410px] text-sm leading-6" style={{ color: palette.soft }}>
                A few details are enough to start. We will come back with the next useful question.
              </p>
              <div className="mt-10 grid max-w-[440px] grid-cols-2 gap-x-5 gap-y-4 border-t pt-6" style={{ borderColor: palette.line }}>
                {["Licensed & insured", "Built in Florida", "One studio, start to finish", "Thoughtful by default"].map((item) => (
                  <div key={item} className="flex items-start gap-2 text-[10px] font-bold uppercase leading-4 tracking-[0.11em]" style={{ color: palette.soft }}>
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: palette.gold }} /> {item}
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20" style={{ backgroundColor: palette.sand }}>
              {submitted ? (
                <div className="flex h-full min-h-[340px] flex-col justify-center">
                  <div className="flex h-11 w-11 items-center justify-center" style={{ backgroundColor: palette.gold, color: palette.ink }}><Check className="h-5 w-5" /></div>
                  <div className="mt-7 text-3xl tracking-[-0.05em]" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>Brief received.</div>
                  <p className="mt-4 max-w-[300px] text-sm leading-6" style={{ color: palette.soft }}>Thanks, {form.name || "there"}. We&apos;ll reply to {form.email || "your inbox"} with the next useful question.</p>
                  <button type="button" onClick={() => { setSubmitted(false); setForm({ name: "", email: "", project: "Gate" }); }} className="mt-8 self-start text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: palette.rust }}>Send another brief</button>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: palette.rust }}>A short brief</div>
                  <label className="mt-8 block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: palette.soft }}>
                    Your name
                    <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 h-12 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7", color: palette.ink }} placeholder="How should we address you?" />
                  </label>
                  <label className="mt-6 block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: palette.soft }}>
                    Email address
                    <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 h-12 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7", color: palette.ink }} placeholder="Where can we reply?" />
                  </label>
                  <label className="mt-6 block text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: palette.soft }}>
                    I am thinking about
                    <select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} className="mt-2 h-12 w-full border-b bg-transparent text-sm outline-none" style={{ borderColor: "#bdb4a7", color: palette.ink }}>
                      <option>Gate</option>
                      <option>Railing</option>
                      <option>Iron door</option>
                      <option>Custom project</option>
                    </select>
                  </label>
                  <button type="submit" className="mt-9 flex min-h-[52px] w-full items-center justify-center gap-3 px-5 text-[10px] font-bold uppercase tracking-[0.17em] transition-transform hover:-translate-y-0.5" style={{ backgroundColor: palette.ink, color: palette.paper }}>
                    Send the brief <ArrowRight className="h-4 w-4" style={{ color: palette.gold }} />
                  </button>
                  <div className="mt-4 flex items-start gap-2 text-[10px] leading-4" style={{ color: palette.soft }}>
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: palette.gold }} /> No automated sales chase. Just a considered reply from the shop.
                  </div>
                </form>
              )}
            </div>
          </section>

          <footer className="flex flex-col justify-between gap-4 px-5 py-7 text-[9px] font-bold uppercase tracking-[0.18em] sm:flex-row sm:items-center sm:px-8 lg:px-12" style={{ backgroundColor: palette.paper, color: palette.soft }}>
            <span style={{ color: palette.ink }}>Iron Transformation / Clearwater, FL</span>
            <span>Measured / fabricated / installed</span>
          </footer>
        </div>
      </div>
    </main>
  );
}

function ArrowDownSmall() {
  return <ChevronDown className="h-3.5 w-3.5" />;
}

export default StudioIndex;
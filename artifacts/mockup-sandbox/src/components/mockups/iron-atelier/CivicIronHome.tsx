import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Hammer,
  Menu,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";

const projects = [
  {
    title: "The Bay House",
    type: "Pivot entry / brushed blackened steel",
    location: "Clearwater / 2024",
    image: "/__mockup/images/residential-driveway-gate-bronze.jpg",
    note: "A quiet, generous threshold designed to catch the morning and hold the line of the house.",
  },
  {
    title: "Palma stair",
    type: "Interior guardrail / satin iron",
    location: "Tampa / 2024",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    note: "A continuous handrail that makes a daily route feel considered, not decorated.",
  },
  {
    title: "North shore edge",
    type: "Porch railing / marine-grade aluminum",
    location: "St. Petersburg / 2023",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
    note: "A fine perimeter that gives the porch its horizon without blocking the water or the light.",
  },
];

const services = [
  { number: "01", title: "Gates", detail: "Arrival, privacy, and a clean first line.", image: "/__mockup/images/gate-entrance-01.jpg" },
  { number: "02", title: "Railings", detail: "Handrails that make movement feel easy.", image: "/__mockup/images/railing-exterior-aluminum.jpg" },
  { number: "03", title: "Doors", detail: "A threshold with architectural weight.", image: "/__mockup/images/railing-ornamental-01.jpg" },
  { number: "04", title: "Fences", detail: "Boundaries with air, rhythm, and intent.", image: "/__mockup/images/residential-backyard-gate-cream.jpg" },
];

const method = [
  { icon: Compass, title: "Read the address", detail: "We start with the sun, the approach, and the way your property already wants to move." },
  { icon: SlidersHorizontal, title: "Edit the line", detail: "Proportion, negative space, and hardware are resolved before anything reaches the shop." },
  { icon: Hammer, title: "Make it hold", detail: "Finishes and joinery are selected for Florida weather and the years after the reveal." },
  { icon: ShieldCheck, title: "Stay close", detail: "One studio carries the work from first measure to final adjustment, without handoffs." },
];

export function CivicIronHome() {
  const [activeProject, setActiveProject] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", project: "Gate or entry" });
  const active = projects[activeProject];

  const nextProject = () => setActiveProject((index) => (index + 1) % projects.length);
  const previousProject = () => setActiveProject((index) => (index - 1 + projects.length) % projects.length);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.name.trim() && form.email.trim()) setSubmitted(true);
  };

  return (
    <main
      className="min-h-[100dvh] overflow-x-hidden bg-[#e8ece8] text-[#122d3a]"
      style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
    >
      <header className="relative z-30 border-b border-[#b9c8c4] bg-[#e8ece8]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[76px] max-w-[1480px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <a href="#top" className="group flex items-center gap-3" aria-label="Iron Transformation home">
            <span className="flex h-9 w-9 items-center justify-center bg-[#122d3a] text-[11px] font-black tracking-[-0.1em] text-[#f1b45a] transition-transform group-hover:rotate-[-6deg]">IT</span>
            <span>
              <span className="block text-[12px] font-black tracking-[0.18em] text-[#122d3a]">IRON TRANSFORMATION</span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.2em] text-[#60757a]">A Florida ironwork office</span>
            </span>
          </a>
          <nav className="hidden items-center gap-8 text-[10px] font-black uppercase tracking-[0.17em] text-[#526b72] md:flex">
            <a href="#work" className="transition-colors hover:text-[#d35f49]">Projects</a>
            <a href="#approach" className="transition-colors hover:text-[#d35f49]">Method</a>
            <a href="#services" className="transition-colors hover:text-[#d35f49]">Services</a>
            <a href="#quote" className="flex items-center gap-2 text-[#122d3a] transition-colors hover:text-[#d35f49]">Open a brief <ArrowUpRight className="h-3.5 w-3.5 text-[#d35f49]" /></a>
          </nav>
          <button
            className="flex h-9 w-9 items-center justify-center border border-[#9fb3b1] text-[#122d3a] md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {menuOpen && (
          <nav className="absolute inset-x-0 top-[76px] border-b border-[#b9c8c4] bg-[#e8ece8] px-5 py-5 shadow-[0_18px_36px_rgba(18,45,58,.14)] md:hidden">
            <div className="grid gap-4 text-[11px] font-black uppercase tracking-[0.17em] text-[#526b72]">
              {[["Projects", "#work"], ["Method", "#approach"], ["Services", "#services"], ["Open a brief", "#quote"]].map(([label, href]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)} className="flex items-center justify-between border-b border-[#c7d3d0] pb-3 hover:text-[#d35f49]">
                  {label}<ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      <section id="top" className="relative border-b border-[#b9c8c4]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.86fr_1.14fr]">
          <div className="flex min-h-[620px] flex-col justify-between px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[calc(100vh-76px)] lg:px-12 lg:py-20">
            <div className="civic-rise">
              <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.23em] text-[#d35f49]">
                <span className="h-2 w-2 bg-[#d35f49]" /> Custom ironwork / Clearwater, FL
              </div>
              <h1 className="mt-8 max-w-[700px] text-[58px] font-semibold leading-[0.87] tracking-[-0.085em] text-[#122d3a] sm:text-[82px] lg:text-[100px]" style={{ fontFamily: "'Space Mono', 'Courier New', monospace" }}>
                Lines that
                <br />
                <em className="font-normal text-[#d35f49]">hold a</em>
                <br />
                place.
              </h1>
              <p className="mt-8 max-w-[410px] text-[15px] leading-7 text-[#5d7377]">
                Custom gates, railings, and doors shaped around the particular weather, light, and pace of Florida living.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="#quote" className="group flex h-12 items-center gap-3 bg-[#d35f49] px-5 text-[10px] font-black uppercase tracking-[0.16em] text-[#f5f0e7] transition-transform hover:-translate-y-0.5">
                  Start a project brief <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>
                <a href="#work" className="flex h-12 items-center gap-2 border border-[#91aaa7] px-5 text-[10px] font-black uppercase tracking-[0.16em] text-[#274954] transition-colors hover:border-[#d35f49] hover:text-[#d35f49]">
                  View the register <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>
            <div className="mt-14 grid max-w-[470px] grid-cols-3 border-t border-[#b9c8c4] pt-5">
              <div><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d35f49]" style={{ fontFamily: "'Space Mono', monospace" }}>25+</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#6e8587]">years making</div></div>
              <div className="border-l border-[#b9c8c4] pl-4"><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d35f49]" style={{ fontFamily: "'Space Mono', monospace" }}>500+</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#6e8587]">Florida installs</div></div>
              <div className="border-l border-[#b9c8c4] pl-4"><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d35f49]" style={{ fontFamily: "'Space Mono', monospace" }}>4.9/5</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#6e8587]">client rating</div></div>
            </div>
          </div>
          <div className="relative min-h-[540px] overflow-hidden border-t border-[#b9c8c4] bg-[#365967] lg:min-h-0 lg:border-l lg:border-t-0">
            <img src="/__mockup/images/gate-entrance-01.jpg" alt="Custom iron driveway gate in Florida sunlight" className="absolute inset-0 h-full w-full object-cover contrast-[1.08] saturate-[0.8]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#122d3a]/90 via-transparent to-[#122d3a]/10" />
            <div className="absolute left-6 top-6 border border-[#f5f0e7]/55 px-3 py-2 text-[9px] font-black uppercase tracking-[0.18em] text-[#f5f0e7] sm:left-10 sm:top-10">Field note 01 / made to fit</div>
            <div className="absolute bottom-6 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-10 sm:left-10 sm:right-10">
              <div className="max-w-[300px] text-[#f5f0e7]">
                <div className="mb-2 text-[9px] font-black uppercase tracking-[0.2em] text-[#f1b45a]">Tampa Bay / 2024</div>
                <div className="text-[28px] font-semibold leading-[0.96] tracking-[-0.05em]" style={{ fontFamily: "'Space Mono', monospace" }}>A clear edge for a house with room to breathe.</div>
              </div>
              <div className="hidden bg-[#f1b45a] px-4 py-3 text-right text-[#122d3a] sm:block"><div className="text-[22px] font-semibold" style={{ fontFamily: "'Space Mono', monospace" }}>01</div><div className="mt-1 text-[8px] font-black uppercase tracking-[0.16em]">Current file</div></div>
            </div>
          </div>
        </div>
      </section>

      <section id="approach" className="border-b border-[#b5c8c2] bg-[#cddbd4]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b border-[#b5c8c2] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d35f49]">01 / The method</div>
            <h2 className="mt-6 max-w-[500px] text-[48px] font-semibold leading-[0.89] tracking-[-0.08em] text-[#122d3a] sm:text-[64px]" style={{ fontFamily: "'Space Mono', monospace" }}>Practical<br /><em className="font-normal text-[#d35f49]">can be</em><br />poetic.</h2>
            <p className="mt-7 max-w-[410px] text-[15px] leading-7 text-[#4e6b70]">Our work is measured in millimetres and in the feeling of arriving home. We leave room for both.</p>
            <a href="#quote" className="mt-8 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#122d3a] hover:text-[#d35f49]">Open the working brief <ArrowRight className="h-4 w-4 text-[#d35f49]" /></a>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#b5c8c2] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {method.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="group p-7 sm:p-9 lg:p-12">
                <div className="flex h-10 w-10 items-center justify-center bg-[#122d3a] text-[#f1b45a] transition-transform group-hover:-translate-y-1"><Icon className="h-4 w-4" /></div>
                <h3 className="mt-8 text-[19px] font-semibold tracking-[-0.04em] text-[#122d3a]" style={{ fontFamily: "'Space Mono', monospace" }}>{title}</h3>
                <p className="mt-3 text-[12px] leading-5 text-[#4f6d70]">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="work" className="bg-[#122d3a] text-[#f5f0e7]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.54fr_1.46fr]">
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#f1b45a]">02 / Project register</div><h2 className="mt-6 text-[48px] font-semibold leading-[0.9] tracking-[-0.08em] sm:text-[62px]" style={{ fontFamily: "'Space Mono', monospace" }}>Made for<br /><em className="font-normal text-[#d35f49]">this light.</em></h2><p className="mt-7 max-w-[310px] text-[13px] leading-6 text-[#b5c6c3]">{active.note}</p></div>
            <div className="mt-12"><div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.17em] text-[#a9bcbb]"><span className="font-mono text-[#f1b45a]">0{activeProject + 1}</span> / 0{projects.length}<span className="h-px w-12 bg-[#4b6972]" />{active.location}</div><div className="mt-5 flex gap-2"><button onClick={previousProject} className="flex h-11 w-11 items-center justify-center border border-[#4b6972] transition-colors hover:border-[#f1b45a] hover:text-[#f1b45a]" aria-label="Previous project"><ChevronLeft className="h-4 w-4" /></button><button onClick={nextProject} className="flex h-11 w-11 items-center justify-center border border-[#4b6972] transition-colors hover:border-[#f1b45a] hover:text-[#f1b45a]" aria-label="Next project"><ChevronRight className="h-4 w-4" /></button></div></div>
          </div>
          <div className="relative min-h-[430px] overflow-hidden lg:min-h-[620px]"><img key={active.image} src={active.image} alt={active.title} className="absolute inset-0 h-full w-full object-cover contrast-[1.06] saturate-[0.78] transition-opacity duration-500" /><div className="absolute inset-0 bg-gradient-to-t from-[#122d3a]/95 via-transparent to-transparent" /><div className="absolute bottom-7 left-6 right-6 flex items-end justify-between gap-5 sm:bottom-10 sm:left-10 sm:right-10"><div><div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#f1b45a]">{active.type}</div><div className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.05em]" style={{ fontFamily: "'Space Mono', monospace" }}>{active.title}</div></div><button onClick={nextProject} className="hidden h-12 w-12 items-center justify-center bg-[#f1b45a] text-[#122d3a] transition-transform hover:-translate-y-1 sm:flex" aria-label="View next project"><ArrowUpRight className="h-5 w-5" /></button></div></div>
        </div>
      </section>

      <section id="services" className="border-b border-[#b9c8c4] bg-[#e8ece8]">
        <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex flex-col justify-between gap-5 border-b border-[#b9c8c4] pb-8 sm:flex-row sm:items-end"><div><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d35f49]">03 / What we make</div><h2 className="mt-4 text-[46px] font-semibold leading-[0.9] tracking-[-0.08em] text-[#122d3a] sm:text-[60px]" style={{ fontFamily: "'Space Mono', monospace" }}>The useful <em className="font-normal text-[#d35f49]">beautiful.</em></h2></div><p className="max-w-[300px] text-[12px] leading-5 text-[#5c7477]">Four studies in making the everyday threshold feel unmistakably yours.</p></div>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {services.map((service) => <a href="#quote" key={service.number} className="group relative min-h-[340px] overflow-hidden bg-[#557879]"><img src={service.image} alt={service.title} className="absolute inset-0 h-full w-full object-cover grayscale-[35%] contrast-[1.05] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" /><div className="absolute inset-0 bg-gradient-to-t from-[#122d3a]/95 via-[#122d3a]/10 to-transparent" /><div className="absolute left-5 right-5 top-5 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-[#f5f0e7]"><span>{service.number}</span><ArrowUpRight className="h-4 w-4 text-[#f1b45a] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></div><div className="absolute bottom-6 left-5 right-5 text-[#f5f0e7]"><div className="text-[29px] font-semibold leading-none tracking-[-0.05em]" style={{ fontFamily: "'Space Mono', monospace" }}>{service.title}</div><div className="mt-2 text-[11px] text-[#d6e0da]">{service.detail}</div></div></a>)}
          </div>
        </div>
      </section>

      <section id="quote" className="bg-[#e8cdbd]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[1fr_0.8fr]">
          <div className="px-5 py-14 sm:px-8 lg:px-12 lg:py-20"><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d35f49]">04 / Your project</div><h2 className="mt-6 max-w-[620px] text-[53px] font-semibold leading-[0.88] tracking-[-0.085em] text-[#122d3a] sm:text-[76px]" style={{ fontFamily: "'Space Mono', monospace" }}>Bring us the <em className="font-normal text-[#d35f49]">rough idea.</em></h2><p className="mt-7 max-w-[410px] text-[14px] leading-6 text-[#566d70]">An address, a photograph, or a sentence about what feels off is enough to start a useful conversation.</p></div>
          <div className="border-t border-[#d1ad9a] bg-[#122d3a] px-5 py-10 text-[#f5f0e7] sm:px-8 lg:border-l lg:border-t-0 lg:px-10 lg:py-14">
            {!submitted ? <form onSubmit={submit}><div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#f1b45a]">A four-minute brief</div><label className="mt-8 block text-[10px] font-black uppercase tracking-[0.15em] text-[#afc0be]">Your name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 h-12 w-full border-b border-[#4b6972] bg-transparent text-[14px] text-[#f5f0e7] outline-none placeholder:text-[#789095] focus:border-[#f1b45a]" placeholder="How should we address you?" /></label><label className="mt-6 block text-[10px] font-black uppercase tracking-[0.15em] text-[#afc0be]">Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 h-12 w-full border-b border-[#4b6972] bg-transparent text-[14px] text-[#f5f0e7] outline-none placeholder:text-[#789095] focus:border-[#f1b45a]" placeholder="Where can we reply?" /></label><label className="mt-6 block text-[10px] font-black uppercase tracking-[0.15em] text-[#afc0be]">I am thinking about<select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} className="mt-2 h-12 w-full border-b border-[#4b6972] bg-[#122d3a] text-[14px] text-[#f5f0e7] outline-none focus:border-[#f1b45a]"><option>Gate or entry</option><option>Porch or stair railing</option><option>Iron fencing</option><option>Something else</option></select></label><button type="submit" className="group mt-9 flex min-h-[52px] w-full items-center justify-center gap-3 bg-[#f1b45a] px-5 text-[10px] font-black uppercase tracking-[0.17em] text-[#122d3a] transition-transform hover:-translate-y-0.5">Send the brief <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button><div className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-[#8fa7a5]"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f1b45a]" /> No automated sales chase. Just a considered reply from the shop.</div></form> : <div className="flex min-h-[330px] flex-col justify-center"><div className="flex h-11 w-11 items-center justify-center bg-[#f1b45a] text-[#122d3a]"><Check className="h-5 w-5" /></div><div className="mt-7 text-[31px] font-semibold leading-none tracking-[-0.05em]" style={{ fontFamily: "'Space Mono', monospace" }}>Brief received.</div><p className="mt-4 max-w-[310px] text-[13px] leading-6 text-[#bbcfcb]">Thanks, {form.name}. We will reply to {form.email} with the next useful question.</p><button onClick={() => { setSubmitted(false); setForm({ name: "", email: "", project: "Gate or entry" }); }} className="mt-8 self-start text-[10px] font-black uppercase tracking-[0.17em] text-[#f1b45a] hover:underline">Send another brief</button></div>}
          </div>
        </div>
      </section>

      <footer className="bg-[#0c222c] px-5 py-8 text-[#91aaa8] sm:px-8 lg:px-12"><div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-5 text-[9px] font-black uppercase tracking-[0.17em] sm:flex-row sm:items-center"><span className="text-[#f5f0e7]">IRON TRANSFORMATION / CLEARWATER, FL</span><div className="flex flex-wrap gap-5"><a href="tel:+18137972316" className="flex items-center gap-2 hover:text-[#f1b45a]"><Phone className="h-3.5 w-3.5" /> +1 813 797 2316</a><span>Measured / fabricated / installed</span></div></div></footer>
      <style>{`
        html { scroll-behavior: smooth; }
        .civic-rise { animation: civic-rise 700ms cubic-bezier(.2,.8,.2,1) both; }
        @keyframes civic-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .civic-rise { animation: none; }
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>
    </main>
  );
}

export default CivicIronHome;
import { useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  MoveRight,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";

type Project = {
  title: string;
  category: string;
  location: string;
  image: string;
  note: string;
  stat: string;
};

const projects: Project[] = [
  {
    title: "The Bay House",
    category: "Pivot entry / blackened steel",
    location: "Clearwater, Florida",
    image: "/__mockup/images/residential-driveway-gate-bronze.jpg",
    note: "A quiet, generous threshold designed to catch the morning and hold the line of the house.",
    stat: "02",
  },
  {
    title: "Palma stair",
    category: "Interior guardrail / satin iron",
    location: "Tampa, Florida",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    note: "A continuous handrail that makes a daily route feel considered, not decorated.",
    stat: "04",
  },
  {
    title: "North shore edge",
    category: "Porch railing / marine-grade aluminum",
    location: "St. Petersburg, Florida",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
    note: "A fine perimeter that gives the porch its horizon without blocking the water or the light.",
    stat: "07",
  },
];

const services = ["Gates", "Railings", "Doors", "Fences"];

export function QuoteRailHome() {
  const [activeProject, setActiveProject] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "" });
  const active = projects[activeProject];

  const showProject = (index: number) => {
    setActiveProject((index + projects.length) % projects.length);
  };

  const submitQuote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.name.trim() && form.email.trim()) setSubmitted(true);
  };

  return (
    <main
      className="min-h-[100dvh] overflow-x-hidden bg-[#faf7f2] text-[#2b2a28]"
      style={{
        fontFamily: "'Plus Jakarta Sans', Arial, sans-serif",
        ["--cream" as string]: "#faf7f2",
        ["--ivory" as string]: "#f3eee6",
        ["--charcoal" as string]: "#2b2a28",
        ["--ink" as string]: "#1c1b19",
        ["--gold" as string]: "#c6a664",
        ["--taupe" as string]: "#8b8277",
      }}
    >
      <header className="border-b border-[#ded6ca] bg-[#faf7f2]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-20 max-w-[1480px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <a href="#top" className="flex items-center gap-3" aria-label="Iron Transformation home">
            <span
              className="flex h-9 w-9 items-center justify-center bg-[#2b2a28] text-[11px] font-bold tracking-[-0.12em] text-[#c6a664]"
              aria-hidden="true"
            >
              IT
            </span>
            <span className="hidden text-[11px] font-bold tracking-[0.18em] text-[#2b2a28] sm:block">
              IRON TRANSFORMATION
            </span>
          </a>

          <nav className="hidden items-center gap-8 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b8277] md:flex">
            <a className="text-[#2b2a28] transition-colors hover:text-[#8a6d31]" href="#work">
              Selected work
            </a>
            <a className="transition-colors hover:text-[#8a6d31]" href="#services">
              Services
            </a>
            <a className="transition-colors hover:text-[#8a6d31]" href="#method">
              Our method
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="tel:+18135550148"
              className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-[#2b2a28] lg:flex"
            >
              <Phone className="h-3.5 w-3.5 text-[#8a6d31]" strokeWidth={1.5} />
              (813) 555-0148
            </a>
            <a
              href="#quote"
              className="hidden border border-[#2b2a28] px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#2b2a28] transition-colors hover:bg-[#2b2a28] hover:text-[#faf7f2] sm:block"
            >
              Start a project
            </a>
            <button
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 items-center justify-center border border-[#ded6ca] text-[#2b2a28] md:hidden"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="border-t border-[#ded6ca] px-5 py-4 md:hidden">
            <div className="mx-auto flex max-w-[1480px] flex-col gap-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6e665d]">
              <a href="#work" onClick={() => setMenuOpen(false)}>Selected work</a>
              <a href="#services" onClick={() => setMenuOpen(false)}>Services</a>
              <a href="#method" onClick={() => setMenuOpen(false)}>Our method</a>
              <a href="#quote" onClick={() => setMenuOpen(false)} className="text-[#8a6d31]">Start a project</a>
            </div>
          </nav>
        )}
      </header>

      <section id="top" className="mx-auto grid max-w-[1480px] border-x border-[#ded6ca] lg:grid-cols-[minmax(340px,0.78fr)_minmax(0,1.65fr)]">
        <aside className="flex flex-col justify-between border-b border-[#ded6ca] px-5 pb-10 pt-12 sm:px-8 lg:min-h-[720px] lg:border-b-0 lg:border-r lg:px-12 lg:pb-14 lg:pt-16">
          <div>
            <p className="mb-8 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.25em] text-[#8a6d31]">
              <span className="h-px w-8 bg-[#c6a664]" />
              Florida iron studio
            </p>
            <h1
              className="max-w-[500px] text-[clamp(3.2rem,6vw,6.4rem)] leading-[0.88] tracking-[-0.045em] text-[#2b2a28]"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              Make an
              <br />
              entrance.
            </h1>
            <p className="mt-8 max-w-[360px] text-sm leading-7 text-[#6e665d]">
              Custom gates, doors, railings, and fences shaped around the architecture and the way you live in it.
            </p>
          </div>

          <div className="mt-14 border-t border-[#ded6ca] pt-5 lg:mt-0">
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#8b8277]">Studio note / 01</p>
                <p className="mt-3 max-w-[245px] text-xs leading-5 text-[#2b2a28]">
                  Gates are our signature. Every line is measured for arrival, privacy, and a little more pause.
                </p>
              </div>
              <ArrowUpRight className="h-5 w-5 shrink-0 text-[#c6a664]" strokeWidth={1.3} />
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 border-t border-[#ded6ca] pt-4">
              <div>
                <p className="font-mono text-xl font-bold text-[#2b2a28]">20+</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8b8277]">Years making</p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold text-[#2b2a28]">FL</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8b8277]">Built local</p>
              </div>
            </div>
          </div>
        </aside>

        <div id="work" className="bg-[#2b2a28] text-[#faf7f2]">
          <div className="flex items-center justify-between border-b border-[#4b4842] px-5 py-4 sm:px-8 lg:px-10">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.17em] text-[#c6a664]">Selected work / 2024</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => showProject(activeProject - 1)}
                aria-label="Previous project"
                className="flex h-9 w-9 items-center justify-center border border-[#5c574e] text-[#faf7f2] transition-colors hover:border-[#c6a664] hover:text-[#c6a664]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => showProject(activeProject + 1)}
                aria-label="Next project"
                className="flex h-9 w-9 items-center justify-center border border-[#5c574e] text-[#faf7f2] transition-colors hover:border-[#c6a664] hover:text-[#c6a664]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid min-h-[560px] lg:grid-cols-[minmax(0,1.25fr)_minmax(245px,0.75fr)]">
            <div className="relative min-h-[420px] overflow-hidden lg:min-h-0">
              <img
                key={active.image}
                src={active.image}
                alt={`${active.title} ironwork`}
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1c1b19]/90 via-transparent to-[#1c1b19]/5" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 lg:p-10">
                <div className="flex items-end justify-between gap-6">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#ddbf7d]">{active.location}</p>
                    <h2
                      className="mt-3 text-4xl leading-none tracking-[-0.03em] text-[#faf7f2] sm:text-5xl"
                      style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
                    >
                      {active.title}
                    </h2>
                  </div>
                  <span className="hidden font-mono text-5xl font-bold text-[#faf7f2]/30 sm:block">{active.stat}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between border-t border-[#4b4842] p-6 sm:p-8 lg:border-l lg:border-t-0 lg:p-10">
              <div>
                <p className="max-w-[250px] text-sm leading-7 text-[#d8d0c5]">{active.note}</p>
                <p className="mt-8 border-l border-[#c6a664] pl-4 text-[10px] font-bold uppercase tracking-[0.17em] text-[#c6a664]">
                  {active.category}
                </p>
              </div>
              <div className="mt-10">
                <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.17em] text-[#8e887f]">Browse projects</p>
                <div className="space-y-2">
                  {projects.map((project, index) => (
                    <button
                      key={project.title}
                      type="button"
                      onClick={() => showProject(index)}
                      className={`group flex w-full items-center justify-between border-b py-3 text-left transition-colors ${
                        index === activeProject ? "border-[#c6a664] text-[#faf7f2]" : "border-[#4b4842] text-[#8e887f] hover:text-[#faf7f2]"
                      }`}
                    >
                      <span className="text-xs">{project.title}</span>
                      <MoveRight className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-1 ${index === activeProject ? "text-[#c6a664]" : ""}`} strokeWidth={1.5} />
                    </button>
                  ))}
                </div>
                <a href="#quote" className="mt-8 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.17em] text-[#faf7f2]">
                  See all work
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#c6a664]" strokeWidth={1.5} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="border-b border-[#ded6ca] bg-[#f3eee6]">
        <div className="mx-auto grid max-w-[1480px] border-x border-[#ded6ca] lg:grid-cols-[0.78fr_1.65fr]">
          <div className="border-b border-[#ded6ca] px-5 py-12 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-16">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b8277]">What we make</p>
            <h2 className="mt-5 max-w-[330px] text-3xl leading-tight tracking-[-0.03em] text-[#2b2a28]" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Useful edges,
              <br />
              beautifully resolved.
            </h2>
          </div>
          <div className="grid sm:grid-cols-2">
            {services.map((service, index) => (
              <a
                href="#quote"
                key={service}
                className="group flex min-h-[150px] items-end justify-between border-b border-[#ded6ca] px-5 py-6 transition-colors hover:bg-[#faf7f2] sm:px-8 lg:min-h-[184px] lg:px-10"
              >
                <div>
                  <p className="font-mono text-[10px] text-[#8a6d31]">0{index + 1}</p>
                  <p className="mt-5 text-lg text-[#2b2a28]">{service}</p>
                </div>
                <ArrowUpRight className="h-5 w-5 text-[#8b8277] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[#8a6d31]" strokeWidth={1.3} />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="method" className="mx-auto grid max-w-[1480px] border-x border-[#ded6ca] lg:grid-cols-[0.78fr_1.65fr]">
        <div className="border-b border-[#ded6ca] px-5 py-12 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-16">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#8b8277]">Our method</p>
          <p className="mt-5 max-w-[275px] text-sm leading-7 text-[#6e665d]">
            One studio, from first measure to final adjustment. No handoffs, no catalogue shortcuts.
          </p>
        </div>
        <div className="grid gap-0 sm:grid-cols-2">
          {["Read the address", "Edit the line", "Make it hold", "Stay close"].map((step, index) => (
            <div key={step} className="border-b border-[#ded6ca] px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
              <p className="font-mono text-[10px] text-[#c6a664]">0{index + 1}</p>
              <p className="mt-6 text-lg text-[#2b2a28]">{step}</p>
              <p className="mt-3 max-w-[230px] text-xs leading-6 text-[#8b8277]">
                {index === 0 && "We start with the sun, the approach, and the way your property wants to move."}
                {index === 1 && "Proportion, negative space, and hardware are resolved before the shop."}
                {index === 2 && "Finishes and joinery are selected for Florida weather and the years after."}
                {index === 3 && "The same studio carries the work from first measure to final adjustment."}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section id="quote" className="bg-[#2b2a28] text-[#faf7f2]">
        <div className="mx-auto grid max-w-[1480px] lg:grid-cols-[1.35fr_0.9fr]">
          <div className="border-b border-[#4b4842] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#c6a664]">Start a project</p>
            <h2 className="mt-5 max-w-[600px] text-5xl leading-[0.93] tracking-[-0.04em] sm:text-6xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
              Tell us where
              <br />
              the line begins.
            </h2>
            <p className="mt-7 max-w-[390px] text-sm leading-7 text-[#b7afa4]">
              Share a little about the project. We will come back with a thoughtful next step within two business days.
            </p>
            <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 text-[10px] font-bold uppercase tracking-[0.15em] text-[#8e887f]">
              <span className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-[#c6a664]" /> Design-led</span>
              <span className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#c6a664]" /> Built in Florida</span>
            </div>
          </div>
          <form onSubmit={submitQuote} className="px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
            {submitted ? (
              <div className="flex min-h-[250px] flex-col justify-center">
                <Check className="h-8 w-8 text-[#c6a664]" strokeWidth={1.4} />
                <h3 className="mt-6 text-3xl text-[#faf7f2]" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>We have your note.</h3>
                <p className="mt-3 max-w-[290px] text-sm leading-6 text-[#b7afa4]">We will be in touch within two business days to learn more about the project.</p>
                <button type="button" onClick={() => setSubmitted(false)} className="mt-8 w-fit text-[10px] font-bold uppercase tracking-[0.16em] text-[#c6a664]">Send another note</button>
              </div>
            ) : (
              <>
                <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7afa4]">
                  Your name
                  <input
                    required
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    className="mt-3 w-full border-0 border-b border-[#5c574e] bg-transparent px-0 py-3 text-sm text-[#faf7f2] outline-none transition-colors placeholder:text-[#6f6a63] focus:border-[#c6a664]"
                    placeholder="Name"
                  />
                </label>
                <label className="mt-8 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7afa4]">
                  Email address
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    className="mt-3 w-full border-0 border-b border-[#5c574e] bg-transparent px-0 py-3 text-sm text-[#faf7f2] outline-none transition-colors placeholder:text-[#6f6a63] focus:border-[#c6a664]"
                    placeholder="you@example.com"
                  />
                </label>
                <label className="mt-8 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#b7afa4]">
                  Project type
                  <span className="relative mt-3 block">
                    <select className="w-full appearance-none border-0 border-b border-[#5c574e] bg-transparent px-0 py-3 text-sm text-[#faf7f2] outline-none focus:border-[#c6a664]">
                      <option className="bg-[#2b2a28]">Gate or entry</option>
                      <option className="bg-[#2b2a28]">Railing or stair</option>
                      <option className="bg-[#2b2a28]">Door or fence</option>
                      <option className="bg-[#2b2a28]">Something custom</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-3 h-4 w-4 text-[#c6a664]" />
                  </span>
                </label>
                <button type="submit" className="mt-10 flex w-full items-center justify-between bg-[#c6a664] px-5 py-4 text-[10px] font-bold uppercase tracking-[0.17em] text-[#2b2a28] transition-colors hover:bg-[#ddbf7d]">
                  Request a conversation
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </>
            )}
          </form>
        </div>
      </section>

      <footer className="border-t border-[#ded6ca] bg-[#faf7f2]">
        <div className="mx-auto flex max-w-[1480px] flex-col gap-5 px-5 py-7 text-[10px] font-bold uppercase tracking-[0.15em] text-[#8b8277] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>Iron Transformation / Florida</span>
          <a className="flex items-center gap-2 text-[#2b2a28]" href="#top">Back to top <ChevronDown className="h-3.5 w-3.5 rotate-180" /></a>
        </div>
      </footer>
    </main>
  );
}
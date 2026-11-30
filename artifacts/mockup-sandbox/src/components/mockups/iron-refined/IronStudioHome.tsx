import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Menu,
  Phone,
  Ruler,
  ShieldCheck,
  X,
} from "lucide-react";

const work = [
  {
    title: "Palm & Pine residence",
    type: "Double driveway gate",
    location: "Tampa Bay, Florida",
    image: "/__mockup/images/gate-entrance-01.jpg",
    note: "A quiet, hand-forged arrival for a home tucked behind live oaks.",
  },
  {
    title: "The Meridian stair",
    type: "Interior ornamental railing",
    location: "Clearwater, Florida",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    note: "Measured curves and a satin-black finish that lets the architecture lead.",
  },
  {
    title: "Coastal line",
    type: "Marine-grade porch railing",
    location: "St. Petersburg, Florida",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
    note: "Lightweight aluminum, built for salt air and long afternoons outside.",
  },
];

const services = [
  { number: "01", title: "Gates", detail: "Arrival, privacy, and a little theatre.", image: "/__mockup/images/gate-entrance-01.jpg" },
  { number: "02", title: "Railings", detail: "Safe lines that belong to the home.", image: "/__mockup/images/railing-exterior-aluminum.jpg" },
  { number: "03", title: "Doors", detail: "A threshold with real presence.", image: "/__mockup/images/railing-ornamental-01.jpg" },
];

export function IronStudioHome() {
  const [activeWork, setActiveWork] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", project: "Driveway gate" });
  const active = work[activeWork];

  const nextWork = () => setActiveWork((index) => (index + 1) % work.length);
  const previousWork = () => setActiveWork((index) => (index - 1 + work.length) % work.length);
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.name.trim() && form.email.trim()) setSubmitted(true);
  };

  return (
    <main
      className="min-h-screen overflow-x-hidden bg-[#f2eee6] text-[#292a26]"
      style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
    >
      <header className="relative z-30 border-b border-[#d7d0c4] bg-[#f2eee6]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[74px] max-w-[1480px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <a href="#top" className="group flex items-center gap-3" aria-label="Iron Transformation home">
            <span className="flex h-9 w-9 items-center justify-center bg-[#292a26] text-[12px] font-bold tracking-[-0.08em] text-[#e5a05e] transition-transform group-hover:rotate-[-6deg]">IT</span>
            <span>
              <span className="block text-[12px] font-bold tracking-[0.18em]">IRON TRANSFORMATION</span>
              <span className="mt-0.5 block text-[9px] uppercase tracking-[0.2em] text-[#8a857b]">Florida fabrication studio</span>
            </span>
          </a>
          <nav className="hidden items-center gap-8 text-[10px] font-bold uppercase tracking-[0.18em] text-[#706d65] md:flex">
            <a href="#work" className="transition-colors hover:text-[#c87c3e]">Selected work</a>
            <a href="#approach" className="transition-colors hover:text-[#c87c3e]">Approach</a>
            <a href="#services" className="transition-colors hover:text-[#c87c3e]">Services</a>
            <a href="#quote" className="flex items-center gap-2 text-[#292a26] transition-colors hover:text-[#c87c3e]">
              Start a project <ArrowUpRight className="h-3.5 w-3.5 text-[#c87c3e]" />
            </a>
          </nav>
          <button
            className="flex h-9 w-9 items-center justify-center border border-[#cfc7ba] text-[#4d4c47] md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {menuOpen && (
          <nav className="absolute inset-x-0 top-[74px] border-b border-[#d7d0c4] bg-[#f2eee6] px-5 py-5 shadow-lg md:hidden">
            <div className="grid gap-4 text-[11px] font-bold uppercase tracking-[0.17em] text-[#5d5a53]">
              {[
                ["Selected work", "#work"],
                ["Approach", "#approach"],
                ["Services", "#services"],
                ["Start a project", "#quote"],
              ].map(([label, href]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)} className="flex items-center justify-between border-b border-[#ddd6ca] pb-3 hover:text-[#c87c3e]">
                  {label}<ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      <section id="top" className="relative border-b border-[#d7d0c4]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.86fr_1.14fr]">
          <div className="flex min-h-[620px] flex-col justify-between px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[calc(100vh-74px)] lg:px-12 lg:py-20">
            <div>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.23em] text-[#a27250]">
                <span className="h-px w-8 bg-[#c87c3e]" /> Custom ironwork / Clearwater, FL
              </div>
              <h1
                className="mt-8 max-w-[700px] text-[58px] font-semibold leading-[0.91] tracking-[-0.075em] text-[#292a26] sm:text-[82px] lg:text-[100px]"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                Steel with
                <br />
                <em className="font-normal text-[#c87c3e]">a sense</em>
                <br />
                of place.
              </h1>
              <p className="mt-8 max-w-[410px] text-[15px] leading-7 text-[#68645d]">
                Hand-finished gates, railings, and doors for Florida homes that deserve more than an off-the-shelf answer.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="#quote" className="group flex h-12 items-center gap-3 bg-[#292a26] px-5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#f2eee6] transition-colors hover:bg-[#c87c3e]">
                  Begin with a conversation <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>
                <a href="#work" className="flex h-12 items-center gap-2 border border-[#bdb5a8] px-5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#4f4d47] transition-colors hover:border-[#c87c3e] hover:text-[#c87c3e]">
                  See the work <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>
            <div className="mt-14 grid max-w-[470px] grid-cols-3 border-t border-[#d7d0c4] pt-5">
              <div>
                <div className="text-[25px] font-semibold tracking-[-0.05em] text-[#c87c3e]" style={{ fontFamily: "Georgia, serif" }}>25+</div>
                <div className="mt-1 text-[9px] uppercase tracking-[0.15em] text-[#8a857b]">Years in the trade</div>
              </div>
              <div className="border-l border-[#d7d0c4] pl-4">
                <div className="text-[25px] font-semibold tracking-[-0.05em] text-[#c87c3e]" style={{ fontFamily: "Georgia, serif" }}>500+</div>
                <div className="mt-1 text-[9px] uppercase tracking-[0.15em] text-[#8a857b]">Florida installs</div>
              </div>
              <div className="border-l border-[#d7d0c4] pl-4">
                <div className="text-[25px] font-semibold tracking-[-0.05em] text-[#c87c3e]" style={{ fontFamily: "Georgia, serif" }}>4.9/5</div>
                <div className="mt-1 text-[9px] uppercase tracking-[0.15em] text-[#8a857b]">Client rating</div>
              </div>
            </div>
          </div>

          <div className="relative min-h-[540px] overflow-hidden border-t border-[#d7d0c4] bg-[#4c4d46] lg:min-h-0 lg:border-l lg:border-t-0">
            <img src="/__mockup/images/gate-entrance-01.jpg" alt="Hand-finished custom driveway gate" className="absolute inset-0 h-full w-full object-cover grayscale-[18%] contrast-[1.06]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/80 via-transparent to-[#292a26]/10" />
            <div className="absolute left-6 top-6 border border-[#eee8dd]/45 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.19em] text-[#f2eee6] sm:left-10 sm:top-10">
              Built in Florida / designed for your address
            </div>
            <div className="absolute bottom-6 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-10 sm:left-10 sm:right-10">
              <div className="max-w-[250px] text-[#f2eee6]">
                <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]"><MapPin className="h-3.5 w-3.5" /> Tampa Bay / 2024</div>
                <div className="text-[27px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>The first thing you see should feel right.</div>
              </div>
              <div className="hidden border border-[#eee8dd]/45 bg-[#292a26]/70 px-4 py-3 text-right text-[#f2eee6] sm:block">
                <div className="text-[22px] font-semibold text-[#e5a05e]" style={{ fontFamily: "Georgia, serif" }}>01</div>
                <div className="mt-1 text-[8px] uppercase tracking-[0.16em] text-[#d7d0c4]">Featured install</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="approach" className="border-b border-[#d7d0c4] bg-[#e8e1d7]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b border-[#d0c7b9] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">01 / The approach</div>
            <h2 className="mt-6 max-w-[500px] text-[48px] font-semibold leading-[0.94] tracking-[-0.07em] sm:text-[64px]" style={{ fontFamily: "Georgia, serif" }}>
              Good ironwork
              <br />
              <em className="font-normal text-[#c87c3e]">does less.</em>
            </h2>
            <p className="mt-7 max-w-[410px] text-[15px] leading-7 text-[#6e685f]">
              We measure twice, edit hard, and finish every piece as if it will be the only thing someone notices. Because sometimes it is.
            </p>
            <a href="#quote" className="mt-8 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#292a26] hover:text-[#c87c3e]">
              Tell us what you are solving <ArrowRight className="h-4 w-4 text-[#c87c3e]" />
            </a>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#d0c7b9] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {[
              { icon: Ruler, label: "Measured, not guessed", detail: "A site visit turns a rough idea into a line that belongs to your home." },
              { icon: ShieldCheck, label: "Built for Florida", detail: "Finishes chosen for sun, salt air, rain, and the occasional storm season." },
              { icon: Check, label: "One studio, start to finish", detail: "Design, fabrication, finish, and install stay under one roof." },
              { icon: Phone, label: "A human reply", detail: "Your first answer comes from someone who knows the work—not a lead funnel." },
            ].map(({ icon: Icon, label, detail }) => (
              <div key={label} className="group p-7 sm:p-9 lg:p-12">
                <div className="flex h-10 w-10 items-center justify-center bg-[#292a26] text-[#e5a05e] transition-transform group-hover:-translate-y-1"><Icon className="h-4 w-4" /></div>
                <h3 className="mt-8 text-[19px] font-semibold tracking-[-0.03em]" style={{ fontFamily: "Georgia, serif" }}>{label}</h3>
                <p className="mt-3 text-[12px] leading-5 text-[#777067]">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="work" className="bg-[#292a26] text-[#f2eee6]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.54fr_1.46fr]">
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#e5a05e]">02 / Selected work</div>
              <h2 className="mt-6 text-[48px] font-semibold leading-[0.93] tracking-[-0.07em] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>
                Made for
                <br />
                <em className="font-normal text-[#e5a05e]">the place.</em>
              </h2>
              <p className="mt-7 max-w-[310px] text-[13px] leading-6 text-[#ada99e]">{active.note}</p>
            </div>
            <div className="mt-12">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.17em] text-[#aaa69b]">
                <span className="font-mono text-[#e5a05e]">0{activeWork + 1}</span> / 0{work.length}
                <span className="h-px w-12 bg-[#5d5f56]" />
                {active.location}
              </div>
              <div className="mt-5 flex gap-2">
                <button onClick={previousWork} className="flex h-11 w-11 items-center justify-center border border-[#5d5f56] transition-colors hover:border-[#e5a05e] hover:text-[#e5a05e]" aria-label="Previous project"><ChevronLeft className="h-4 w-4" /></button>
                <button onClick={nextWork} className="flex h-11 w-11 items-center justify-center border border-[#5d5f56] transition-colors hover:border-[#e5a05e] hover:text-[#e5a05e]" aria-label="Next project"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
          <div className="relative min-h-[430px] overflow-hidden lg:min-h-[620px]">
            <img key={active.image} src={active.image} alt={active.title} className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-transparent to-transparent" />
            <div className="absolute bottom-7 left-6 right-6 flex items-end justify-between gap-5 sm:bottom-10 sm:left-10 sm:right-10">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e5a05e]">{active.type}</div>
                <div className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{active.title}</div>
              </div>
              <button onClick={nextWork} className="hidden h-12 w-12 items-center justify-center bg-[#e5a05e] text-[#292a26] transition-colors hover:bg-[#f1b477] sm:flex" aria-label="View next project"><ArrowUpRight className="h-5 w-5" /></button>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="border-b border-[#d7d0c4] bg-[#f2eee6]">
        <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex flex-col justify-between gap-5 border-b border-[#d7d0c4] pb-8 sm:flex-row sm:items-end">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">03 / What we make</div>
              <h2 className="mt-4 text-[46px] font-semibold leading-none tracking-[-0.07em] sm:text-[60px]" style={{ fontFamily: "Georgia, serif" }}>The useful <em className="font-normal text-[#c87c3e]">beautiful.</em></h2>
            </div>
            <p className="max-w-[300px] text-[12px] leading-5 text-[#777067]">Three ways to make an entrance. Nothing templated, nothing added just to fill space.</p>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {services.map((service) => (
              <a href="#quote" key={service.number} className="group relative min-h-[360px] overflow-hidden bg-[#c4bdb1]">
                <img src={service.image} alt={service.title} className="absolute inset-0 h-full w-full object-cover grayscale-[35%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#292a26]/90 via-[#292a26]/10 to-transparent" />
                <div className="absolute left-5 right-5 top-5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[#f2eee6]"><span>{service.number}</span><ArrowUpRight className="h-4 w-4 text-[#e5a05e] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></div>
                <div className="absolute bottom-6 left-5 right-5 text-[#f2eee6]">
                  <div className="text-[29px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{service.title}</div>
                  <div className="mt-2 text-[11px] text-[#ddd5c8]">{service.detail}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="quote" className="bg-[#e8e1d7]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[1fr_0.8fr]">
          <div className="px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a27250]">04 / Your project</div>
            <h2 className="mt-6 max-w-[620px] text-[53px] font-semibold leading-[0.91] tracking-[-0.075em] sm:text-[76px]" style={{ fontFamily: "Georgia, serif" }}>Start with the thing you want to <em className="font-normal text-[#c87c3e]">change.</em></h2>
            <p className="mt-7 max-w-[410px] text-[14px] leading-6 text-[#6e685f]">Tell us the useful version. A photo, a rough idea, or just the address is enough for a good first reply.</p>
          </div>
          <div className="border-t border-[#d0c7b9] bg-[#292a26] px-5 py-10 text-[#f2eee6] sm:px-8 lg:border-l lg:border-t-0 lg:px-10 lg:py-14">
            {!submitted ? (
              <form onSubmit={submit}>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5a05e]">A short first step</div>
                <label className="mt-8 block text-[10px] font-bold uppercase tracking-[0.15em] text-[#aaa69b]">Your name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 h-12 w-full border-b border-[#5a5c53] bg-transparent text-[14px] text-[#f2eee6] outline-none transition-colors placeholder:text-[#6f7169] focus:border-[#e5a05e]" placeholder="How should we address you?" /></label>
                <label className="mt-6 block text-[10px] font-bold uppercase tracking-[0.15em] text-[#aaa69b]">Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 h-12 w-full border-b border-[#5a5c53] bg-transparent text-[14px] text-[#f2eee6] outline-none transition-colors placeholder:text-[#6f7169] focus:border-[#e5a05e]" placeholder="Where can we reply?" /></label>
                <label className="mt-6 block text-[10px] font-bold uppercase tracking-[0.15em] text-[#aaa69b]">I am thinking about<select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} className="mt-2 h-12 w-full border-b border-[#5a5c53] bg-[#292a26] text-[14px] text-[#f2eee6] outline-none focus:border-[#e5a05e]"><option>Driveway gate</option><option>Porch or stair railing</option><option>Iron entry door</option><option>Something else</option></select></label>
                <button type="submit" className="group mt-9 flex h-13 min-h-[52px] w-full items-center justify-center gap-3 bg-[#e5a05e] px-5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#292a26] transition-colors hover:bg-[#f1b477]">Send the first note <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button>
                <div className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-[#85867c]"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e5a05e]" /> No sales sequence. Just a useful reply from a person who knows the work.</div>
              </form>
            ) : (
              <div className="flex min-h-[330px] flex-col justify-center">
                <div className="flex h-11 w-11 items-center justify-center bg-[#e5a05e] text-[#292a26]"><Check className="h-5 w-5" /></div>
                <div className="mt-7 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>It is on our bench.</div>
                <p className="mt-4 max-w-[310px] text-[13px] leading-6 text-[#b9b8ad]">Thanks, {form.name}. We will reply to {form.email} with the next useful question.</p>
                <button onClick={() => { setSubmitted(false); setForm({ name: "", email: "", project: "Driveway gate" }); }} className="mt-8 self-start text-[10px] font-bold uppercase tracking-[0.17em] text-[#e5a05e] hover:underline">Send another note</button>
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="bg-[#292a26] px-5 py-8 text-[#aaa69b] sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-5 text-[9px] font-bold uppercase tracking-[0.17em] sm:flex-row sm:items-center">
          <span className="text-[#f2eee6]">IRON TRANSFORMATION / CLEARWATER, FL</span>
          <div className="flex flex-wrap gap-5"><a href="tel:+18137972316" className="flex items-center gap-2 hover:text-[#e5a05e]"><Phone className="h-3.5 w-3.5" /> +1 813 797 2316</a><span>Licensed / insured / built to last</span></div>
        </div>
      </footer>
      <style>{`
        html { scroll-behavior: smooth; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>
    </main>
  );
}

export default IronStudioHome;
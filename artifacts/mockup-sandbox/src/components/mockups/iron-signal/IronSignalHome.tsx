import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Menu,
  MapPin,
  Phone,
  Ruler,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const work = [
  {
    title: "Casa Solana",
    type: "Sunset driveway gate",
    location: "St. Petersburg / 2024",
    image: "/__mockup/images/residential-driveway-gate-bronze.jpg",
    note: "A warm bronze threshold that catches the last light, then disappears into the palms.",
  },
  {
    title: "North Shore stair",
    type: "Interior railing",
    location: "Clearwater / 2024",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    note: "A measured sweep of iron, softened with a chalk finish for a home full of morning light.",
  },
  {
    title: "Garden room",
    type: "Backyard gate",
    location: "Tampa Bay / 2023",
    image: "/__mockup/images/residential-backyard-gate-cream.jpg",
    note: "Privacy without heaviness: a small, quiet detail that makes the garden feel held.",
  },
];

const services = [
  { number: "01", title: "Gates", detail: "A clear welcome, built for weather.", image: "/__mockup/images/gate-entrance-01.jpg" },
  { number: "02", title: "Railings", detail: "The safe line can still be beautiful.", image: "/__mockup/images/railing-exterior-aluminum.jpg" },
  { number: "03", title: "Doors", detail: "Make the threshold count.", image: "/__mockup/images/railing-ornamental-01.jpg" },
  { number: "04", title: "Fences", detail: "Boundaries with breathing room.", image: "/__mockup/images/residential-backyard-gate-cream.jpg" },
  { number: "05", title: "Stairs", detail: "Curves that carry the room.", image: "/__mockup/images/railing-ornamental-01.jpg" },
];

const approach = [
  { icon: Ruler, title: "Measured in daylight", detail: "We visit, listen, and draw the line where it will actually live." },
  { icon: ShieldCheck, title: "Ready for Florida", detail: "Powder coat and hardware chosen for salt, sun, rain, and real use." },
  { icon: Sparkles, title: "Edited with care", detail: "Every flourish earns its place. The best detail is the one that feels inevitable." },
  { icon: Phone, title: "A person answers", detail: "Your first reply comes from the studio, not a lead-routing machine." },
];

export function IronSignalHome() {
  const [activeWork, setActiveWork] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", project: "Driveway gate" });
  const active = work[activeWork];

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.name.trim() && form.email.trim()) setSubmitted(true);
  };

  return (
    <main
      className="min-h-[100dvh] overflow-x-hidden bg-[#f7f1e8] text-[#18313a]"
      style={{ fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif" }}
    >
      <header className="relative z-30 border-b border-[#d8d5c8] bg-[#f7f1e8]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[76px] max-w-[1480px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <a href="#top" className="group flex items-center gap-3" aria-label="Iron Transformation home">
            <span className="flex h-9 w-9 rotate-[-4deg] items-center justify-center rounded-[11px] bg-[#18313a] text-[11px] font-black tracking-[-0.1em] text-[#f4c572] transition-transform group-hover:rotate-0">IT</span>
            <span>
              <span className="block text-[12px] font-black tracking-[0.18em] text-[#18313a]">IRON TRANSFORMATION</span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.2em] text-[#7c8580]">Objects for the everyday</span>
            </span>
          </a>
          <nav className="hidden items-center gap-8 text-[10px] font-black uppercase tracking-[0.17em] text-[#64716e] md:flex">
            <a href="#work" className="transition-colors hover:text-[#e56f5d]">Selected work</a>
            <a href="#approach" className="transition-colors hover:text-[#e56f5d]">Our method</a>
            <a href="#services" className="transition-colors hover:text-[#e56f5d]">What we make</a>
            <a href="#quote" className="flex items-center gap-2 text-[#18313a] transition-colors hover:text-[#e56f5d]">Start a project <ArrowUpRight className="h-3.5 w-3.5 text-[#e56f5d]" /></a>
          </nav>
          <button
            className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#bcc8c1] text-[#18313a] md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        {menuOpen && (
          <nav className="absolute inset-x-0 top-[76px] border-b border-[#d8d5c8] bg-[#f7f1e8] px-5 py-5 shadow-[0_16px_30px_rgba(24,49,58,.1)] md:hidden">
            <div className="grid gap-4 text-[11px] font-black uppercase tracking-[0.17em] text-[#526360]">
              {[["Selected work", "#work"], ["Our method", "#approach"], ["What we make", "#services"], ["Start a project", "#quote"]].map(([label, href]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)} className="flex items-center justify-between border-b border-[#dedbd0] pb-3 hover:text-[#e56f5d]">
                  {label}<ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      <section id="top" className="relative border-b border-[#d8d5c8]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.86fr_1.14fr]">
          <div className="flex min-h-[620px] flex-col justify-between px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[calc(100vh-76px)] lg:px-12 lg:py-20">
            <div className="signal-rise">
              <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.23em] text-[#d45e4e]">
                <span className="h-2 w-2 rounded-full bg-[#e56f5d]" /> Custom ironwork / Clearwater, FL
              </div>
              <h1 className="mt-8 max-w-[700px] text-[58px] font-semibold leading-[0.9] tracking-[-0.075em] text-[#18313a] sm:text-[82px] lg:text-[100px]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                Good metal
                <br />
                <em className="font-normal text-[#e56f5d]">feels like</em>
                <br />
                home.
              </h1>
              <p className="mt-8 max-w-[410px] text-[15px] leading-7 text-[#62726e]">
                Hand-finished gates, railings, and doors for Florida homes with a little more sun in them.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="#quote" className="group flex h-12 items-center gap-3 rounded-[11px] bg-[#e56f5d] px-5 text-[10px] font-black uppercase tracking-[0.16em] text-[#fff8ef] transition-transform hover:-translate-y-0.5">
                  Begin a conversation <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>
                <a href="#work" className="flex h-12 items-center gap-2 rounded-[11px] border border-[#acbdb5] px-5 text-[10px] font-black uppercase tracking-[0.16em] text-[#39514f] transition-colors hover:border-[#e56f5d] hover:text-[#d45e4e]">
                  See the work <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>
            <div className="mt-14 grid max-w-[470px] grid-cols-3 border-t border-[#d8d5c8] pt-5">
              <div><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d45e4e]" style={{ fontFamily: "Georgia, serif" }}>25+</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#89928c]">years in the trade</div></div>
              <div className="border-l border-[#d8d5c8] pl-4"><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d45e4e]" style={{ fontFamily: "Georgia, serif" }}>500+</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#89928c]">Florida installs</div></div>
              <div className="border-l border-[#d8d5c8] pl-4"><div className="text-[25px] font-semibold tracking-[-0.05em] text-[#d45e4e]" style={{ fontFamily: "Georgia, serif" }}>4.9/5</div><div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#89928c]">client rating</div></div>
            </div>
          </div>
          <div className="relative min-h-[540px] overflow-hidden border-t border-[#d8d5c8] bg-[#395d63] lg:min-h-0 lg:border-l lg:border-t-0">
            <img src="/__mockup/images/residential-driveway-gate-bronze.jpg" alt="Bronze driveway gate in Florida sunlight" className="absolute inset-0 h-full w-full object-cover contrast-[1.04] saturate-[0.9]" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#18313a]/85 via-transparent to-[#18313a]/10" />
            <div className="absolute left-6 top-6 rounded-full border border-[#fff8ef]/55 px-3 py-2 text-[9px] font-black uppercase tracking-[0.18em] text-[#fff8ef] sm:left-10 sm:top-10">Built here / meant to last</div>
            <div className="absolute bottom-6 left-5 right-5 flex items-end justify-between gap-4 sm:bottom-10 sm:left-10 sm:right-10">
              <div className="max-w-[290px] text-[#fff8ef]">
                <div className="mb-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-[#f4c572]"><MapPin className="h-3.5 w-3.5" /> St. Petersburg / 2024</div>
                <div className="text-[28px] font-semibold leading-[0.98] tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>The first hello to your house.</div>
              </div>
              <div className="hidden rounded-[11px] bg-[#f4c572] px-4 py-3 text-right text-[#18313a] sm:block"><div className="text-[22px] font-semibold" style={{ fontFamily: "Georgia, serif" }}>01</div><div className="mt-1 text-[8px] font-black uppercase tracking-[0.16em]">Featured install</div></div>
            </div>
          </div>
        </div>
      </section>

      <section id="approach" className="border-b border-[#d8d5c8] bg-[#dce9df]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b border-[#c1d4c8] px-5 py-14 sm:px-8 lg:border-b-0 lg:border-r lg:px-12 lg:py-20">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d45e4e]">01 / Our method</div>
            <h2 className="mt-6 max-w-[500px] text-[48px] font-semibold leading-[0.94] tracking-[-0.07em] text-[#18313a] sm:text-[64px]" style={{ fontFamily: "Georgia, serif" }}>Make it useful.<br /><em className="font-normal text-[#d45e4e]">Make it yours.</em></h2>
            <p className="mt-7 max-w-[410px] text-[15px] leading-7 text-[#5d7069]">A good piece of ironwork solves a practical problem and quietly changes the way a room or arrival feels.</p>
            <a href="#quote" className="mt-8 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#18313a] hover:text-[#d45e4e]">Tell us what you are solving <ArrowRight className="h-4 w-4 text-[#d45e4e]" /></a>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#c1d4c8] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {approach.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="group p-7 sm:p-9 lg:p-12">
                <div className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-[#18313a] text-[#f4c572] transition-transform group-hover:-translate-y-1"><Icon className="h-4 w-4" /></div>
                <h3 className="mt-8 text-[19px] font-semibold tracking-[-0.03em] text-[#18313a]" style={{ fontFamily: "Georgia, serif" }}>{title}</h3>
                <p className="mt-3 text-[12px] leading-5 text-[#60736b]">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="work" className="bg-[#18313a] text-[#fff8ef]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[0.54fr_1.46fr]">
          <div className="flex flex-col justify-between px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
            <div><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#f4c572]">02 / Selected work</div><h2 className="mt-6 text-[48px] font-semibold leading-[0.93] tracking-[-0.07em] sm:text-[62px]" style={{ fontFamily: "Georgia, serif" }}>Made for<br /><em className="font-normal text-[#e56f5d]">your light.</em></h2><p className="mt-7 max-w-[310px] text-[13px] leading-6 text-[#b7c6bf]">{active.note}</p></div>
            <div className="mt-12"><div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.17em] text-[#afbeb7]"><span className="font-mono text-[#f4c572]">0{activeWork + 1}</span> / 0{work.length}<span className="h-px w-12 bg-[#46636a]" />{active.location}</div><div className="mt-5 flex gap-2"><button onClick={() => setActiveWork((index) => (index - 1 + work.length) % work.length)} className="flex h-11 w-11 items-center justify-center rounded-[11px] border border-[#46636a] transition-colors hover:border-[#f4c572] hover:text-[#f4c572]" aria-label="Previous project"><ChevronLeft className="h-4 w-4" /></button><button onClick={() => setActiveWork((index) => (index + 1) % work.length)} className="flex h-11 w-11 items-center justify-center rounded-[11px] border border-[#46636a] transition-colors hover:border-[#f4c572] hover:text-[#f4c572]" aria-label="Next project"><ChevronRight className="h-4 w-4" /></button></div></div>
          </div>
          <div className="relative min-h-[430px] overflow-hidden lg:min-h-[620px]"><img key={active.image} src={active.image} alt={active.title} className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500" /><div className="absolute inset-0 bg-gradient-to-t from-[#18313a]/90 via-transparent to-transparent" /><div className="absolute bottom-7 left-6 right-6 flex items-end justify-between gap-5 sm:bottom-10 sm:left-10 sm:right-10"><div><div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#f4c572]">{active.type}</div><div className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{active.title}</div></div><button onClick={() => setActiveWork((index) => (index + 1) % work.length)} className="hidden h-12 w-12 items-center justify-center rounded-[11px] bg-[#f4c572] text-[#18313a] transition-transform hover:-translate-y-1 sm:flex" aria-label="View next project"><ArrowUpRight className="h-5 w-5" /></button></div></div>
        </div>
      </section>

      <section id="services" className="border-b border-[#d8d5c8] bg-[#f7f1e8]">
        <div className="mx-auto max-w-[1480px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="flex flex-col justify-between gap-5 border-b border-[#d8d5c8] pb-8 sm:flex-row sm:items-end"><div><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d45e4e]">03 / What we make</div><h2 className="mt-4 text-[46px] font-semibold leading-none tracking-[-0.07em] text-[#18313a] sm:text-[60px]" style={{ fontFamily: "Georgia, serif" }}>The useful <em className="font-normal text-[#e56f5d]">beautiful.</em></h2></div><p className="max-w-[300px] text-[12px] leading-5 text-[#687872]">Five ways to give your home a stronger line and a softer landing.</p></div>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
            {services.map((service) => <a href="#quote" key={service.number} className="group relative min-h-[330px] overflow-hidden rounded-[15px] bg-[#a9bdb2]"><img src={service.image} alt={service.title} className="absolute inset-0 h-full w-full object-cover grayscale-[20%] transition-transform duration-700 group-hover:scale-105 group-hover:grayscale-0" /><div className="absolute inset-0 bg-gradient-to-t from-[#18313a]/90 via-[#18313a]/10 to-transparent" /><div className="absolute left-5 right-5 top-5 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em] text-[#fff8ef]"><span>{service.number}</span><ArrowUpRight className="h-4 w-4 text-[#f4c572] transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" /></div><div className="absolute bottom-6 left-5 right-5 text-[#fff8ef]"><div className="text-[29px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>{service.title}</div><div className="mt-2 text-[11px] text-[#dbe4da]">{service.detail}</div></div></a>)}
          </div>
        </div>
      </section>

      <section id="quote" className="bg-[#f1d8c4]">
        <div className="mx-auto grid max-w-[1480px] grid-cols-1 lg:grid-cols-[1fr_0.8fr]">
          <div className="px-5 py-14 sm:px-8 lg:px-12 lg:py-20"><div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#d45e4e]">04 / Your project</div><h2 className="mt-6 max-w-[620px] text-[53px] font-semibold leading-[0.91] tracking-[-0.075em] text-[#18313a] sm:text-[76px]" style={{ fontFamily: "Georgia, serif" }}>Start with the thing you want to <em className="font-normal text-[#d45e4e]">change.</em></h2><p className="mt-7 max-w-[410px] text-[14px] leading-6 text-[#64716e]">A photo, a rough idea, or just the address is enough for a good first reply.</p></div>
          <div className="border-t border-[#d9bca8] bg-[#18313a] px-5 py-10 text-[#fff8ef] sm:px-8 lg:border-l lg:border-t-0 lg:px-10 lg:py-14">
            {!submitted ? <form onSubmit={submit}><div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#f4c572]">A short first step</div><label className="mt-8 block text-[10px] font-black uppercase tracking-[0.15em] text-[#b7c6bf]">Your name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 h-12 w-full border-b border-[#46636a] bg-transparent text-[14px] text-[#fff8ef] outline-none placeholder:text-[#70857f] focus:border-[#f4c572]" placeholder="How should we address you?" /></label><label className="mt-6 block text-[10px] font-black uppercase tracking-[0.15em] text-[#b7c6bf]">Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 h-12 w-full border-b border-[#46636a] bg-transparent text-[14px] text-[#fff8ef] outline-none placeholder:text-[#70857f] focus:border-[#f4c572]" placeholder="Where can we reply?" /></label><label className="mt-6 block text-[10px] font-black uppercase tracking-[0.15em] text-[#b7c6bf]">I am thinking about<select value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} className="mt-2 h-12 w-full border-b border-[#46636a] bg-[#18313a] text-[14px] text-[#fff8ef] outline-none focus:border-[#f4c572]"><option>Driveway gate</option><option>Porch or stair railing</option><option>Iron entry door</option><option>Something else</option></select></label><button type="submit" className="group mt-9 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-[11px] bg-[#f4c572] px-5 text-[10px] font-black uppercase tracking-[0.17em] text-[#18313a] transition-transform hover:-translate-y-0.5">Send the first note <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button><div className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-[#90a39d]"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f4c572]" /> No sales sequence. Just a useful reply from a person who knows the work.</div></form> : <div className="flex min-h-[330px] flex-col justify-center"><div className="flex h-11 w-11 items-center justify-center rounded-[11px] bg-[#f4c572] text-[#18313a]"><Check className="h-5 w-5" /></div><div className="mt-7 text-[31px] font-semibold leading-none tracking-[-0.04em]" style={{ fontFamily: "Georgia, serif" }}>It is on our bench.</div><p className="mt-4 max-w-[310px] text-[13px] leading-6 text-[#c0cfca]">Thanks, {form.name}. We will reply to {form.email} with the next useful question.</p><button onClick={() => { setSubmitted(false); setForm({ name: "", email: "", project: "Driveway gate" }); }} className="mt-8 self-start text-[10px] font-black uppercase tracking-[0.17em] text-[#f4c572] hover:underline">Send another note</button></div>}
          </div>
        </div>
      </section>

      <footer className="bg-[#10262e] px-5 py-8 text-[#9aaca4] sm:px-8 lg:px-12"><div className="mx-auto flex max-w-[1480px] flex-col justify-between gap-5 text-[9px] font-black uppercase tracking-[0.17em] sm:flex-row sm:items-center"><span className="text-[#fff8ef]">IRON TRANSFORMATION / CLEARWATER, FL</span><div className="flex flex-wrap gap-5"><a href="tel:+18137972316" className="flex items-center gap-2 hover:text-[#f4c572]"><Phone className="h-3.5 w-3.5" /> +1 813 797 2316</a><span>Licensed / insured / built to last</span></div></div></footer>
      <style>{`
        html { scroll-behavior: smooth; }
        .signal-rise { animation: signal-rise 700ms cubic-bezier(.2,.8,.2,1) both; }
        @keyframes signal-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .signal-rise { animation: none; }
          *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
        }
      `}</style>
    </main>
  );
}

export default IronSignalHome;
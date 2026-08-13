import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Compass,
  Hammer,
  MapPin,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const projects = [
  {
    id: "gate",
    number: "01",
    title: "Driveway gate",
    note: "Arrival, privacy, and a first impression that holds.",
    image: "/__mockup/images/gate-entrance-01.jpg",
    range: "$4,800–$12,000",
  },
  {
    id: "rail",
    number: "02",
    title: "Porch railings",
    note: "Safe lines, measured to the way your home is used.",
    image: "/__mockup/images/railing-exterior-aluminum.jpg",
    range: "$2,400–$7,500",
  },
  {
    id: "door",
    number: "03",
    title: "Iron entry door",
    note: "A hand-finished threshold with real presence.",
    image: "/__mockup/images/railing-ornamental-01.jpg",
    range: "$5,900–$16,000",
  },
];

const finishes = [
  { id: "graphite", title: "Graphite", detail: "Quiet, architectural", color: "#343431" },
  { id: "bronze", title: "Weathered bronze", detail: "Warm, lived-in", color: "#8b684e" },
  { id: "sand", title: "Soft sand", detail: "Light, coastal", color: "#b7a48a" },
];

const contexts = [
  { id: "home", title: "My home", caption: "Residential project", icon: "⌂" },
  { id: "builder", title: "A client project", caption: "Builder or designer", icon: "▦" },
  { id: "commercial", title: "A commercial site", caption: "Business or property", icon: "▤" },
];

export function ProjectConcierge() {
  const [step, setStep] = useState(1);
  const [projectId, setProjectId] = useState("gate");
  const [finishId, setFinishId] = useState("graphite");
  const [contextId, setContextId] = useState("home");
  const [quantity, setQuantity] = useState(1);
  const [contact, setContact] = useState({ name: "", email: "" });
  const [submitted, setSubmitted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const project = projects.find((item) => item.id === projectId) ?? projects[0];
  const finish = finishes.find((item) => item.id === finishId) ?? finishes[0];
  const context = contexts.find((item) => item.id === contextId) ?? contexts[0];
  const progress = step === 1 ? "01 / 03" : step === 2 ? "02 / 03" : "03 / 03";

  const next = () => setStep((current) => Math.min(3, current + 1));
  const back = () => setStep((current) => Math.max(1, current - 1));
  const submit = () => {
    if (contact.name.trim() && contact.email.trim()) setSubmitted(true);
  };

  return (
    <main
      className="min-h-screen w-full overflow-hidden bg-[#eee9df] text-[#242522]"
      style={{ fontFamily: "'Trebuchet MS', ui-sans-serif, sans-serif" }}
    >
      <header className="flex h-[76px] items-center justify-between border-b border-[#d8d0c2] bg-[#f5f1e9] px-6 sm:px-10 lg:px-14">
        <div className="flex items-center gap-4">
          <div className="flex h-9 w-9 items-center justify-center bg-[#252722] text-[#e7a15d]">
            <span className="text-lg font-semibold">IT</span>
          </div>
          <div>
            <div className="text-[12px] font-bold tracking-[0.23em] text-[#252722]">IRON TRANSFORMATION</div>
            <div className="mt-0.5 text-[9px] uppercase tracking-[0.18em] text-[#8d887e]">Florida fabrication studio</div>
          </div>
        </div>
        <div className="hidden items-center gap-7 text-[10px] font-bold uppercase tracking-[0.16em] text-[#77736b] md:flex">
          <span className="flex items-center gap-2 text-[#4b5147]"><span className="h-1.5 w-1.5 rounded-full bg-[#6e8a62]" /> Studio concierge</span>
          <span className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-[#df9353]" /> Replies in 24 hours</span>
          <button onClick={() => setShowHelp(true)} className="flex items-center gap-2 transition-colors hover:text-[#d47d3b]"><CircleHelp className="h-3.5 w-3.5" /> Need help?</button>
        </div>
        <button onClick={() => setShowHelp(true)} className="flex h-9 w-9 items-center justify-center border border-[#d3cabc] text-[#57544e] md:hidden" aria-label="Open help">
          <CircleHelp className="h-4 w-4" />
        </button>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-76px)] max-w-[1640px] grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)_330px]">
        <aside className="hidden border-r border-[#d8d0c2] bg-[#e9e3d8] px-8 py-12 lg:block">
          <div className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#a07c5c]">Your project brief</div>
          <h1 className="mt-5 max-w-[150px] text-[36px] font-bold leading-[0.92] tracking-[-0.06em]" style={{ fontFamily: "Georgia, serif" }}>
            Make a good first move.
          </h1>
          <p className="mt-5 text-[12px] leading-5 text-[#77736b]">Answer three useful questions. We will turn the answers into a measured starting point.</p>

          <div className="mt-14 space-y-7">
            {[["01", "Project type"], ["02", "Material + finish"], ["03", "Your context"]].map(([number, label], index) => (
              <button
                key={number}
                onClick={() => setStep(index + 1)}
                className={`group flex w-full items-start gap-3 text-left ${step === index + 1 ? "text-[#242522]" : "text-[#9c9588]"}`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center border text-[10px] font-bold ${step === index + 1 ? "border-[#dc9150] bg-[#dc9150] text-[#252722]" : "border-[#cfc5b6]"}`}>{number}</span>
                <span className="pt-1 text-[10px] font-bold uppercase tracking-[0.15em]">{label}</span>
              </button>
            ))}
          </div>

          <div className="mt-16 border-t border-[#d2c8b9] pt-5">
            <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">Studio note</div>
            <p className="mt-3 text-[12px] leading-5 text-[#77736b]">“The best ironwork feels inevitable — as if the house was waiting for it.”</p>
            <div className="mt-4 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.15em] text-[#55524b]"><span className="h-6 w-6 rounded-full bg-[#252722] text-center leading-6 text-[#e7a15d]">MR</span> Mateo / Design lead</div>
          </div>
        </aside>

        <section className="min-w-0 px-5 py-7 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a07c5c]">A quieter way to quote</div>
            <div className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#8f887d]">{progress}</div>
          </div>
          <div className="mt-3 h-[3px] w-full bg-[#d8d0c2]"><div className="h-full bg-[#dc9150] transition-all duration-500" style={{ width: `${(step / 3) * 100}%` }} /></div>

          {step === 1 && (
            <div className="mt-12 animate-[fadein_.35s_ease-out]">
              <div className="max-w-xl">
                <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Compass className="h-4 w-4" /> Start with the thing you are solving</div>
                <h2 className="mt-4 text-[44px] font-bold leading-[0.95] tracking-[-0.065em] sm:text-[58px]" style={{ fontFamily: "Georgia, serif" }}>What should feel<br /><em className="font-normal text-[#c8763b]">different?</em></h2>
                <p className="mt-5 max-w-md text-[14px] leading-6 text-[#77736b]">This is not a product catalog. Your answer gives our team the right lens for the first conversation.</p>
              </div>
              <div className="mt-10 grid gap-4 md:grid-cols-3">
                {projects.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setProjectId(item.id)}
                    className={`group relative overflow-hidden border text-left transition-all duration-300 hover:-translate-y-1 ${projectId === item.id ? "border-[#dc9150] bg-[#f5f1e9] shadow-[6px_6px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6]"}`}
                  >
                    <div className="relative h-[170px] overflow-hidden bg-[#d4cdbf]">
                      <img src={item.image} alt={item.title} className={`h-full w-full object-cover transition-all duration-500 ${projectId === item.id ? "scale-105 saturate-[.9]" : "grayscale-[35%] opacity-80 group-hover:grayscale-0 group-hover:opacity-100"}`} />
                      <div className="absolute left-3 top-3 flex h-7 w-7 items-center justify-center bg-[#f5f1e9] text-[10px] font-bold text-[#c8763b]">{item.number}</div>
                      {projectId === item.id && <div className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#dc9150] text-[#252722]"><Check className="h-4 w-4" /></div>}
                    </div>
                    <div className="p-5">
                      <div className="text-[18px] font-bold tracking-[-0.03em]" style={{ fontFamily: "Georgia, serif" }}>{item.title}</div>
                      <div className="mt-2 text-[11px] leading-4 text-[#77736b]">{item.note}</div>
                      <div className="mt-5 border-t border-[#d8d0c2] pt-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#a07c5c]">Typical {item.range}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-12 max-w-3xl animate-[fadein_.35s_ease-out]">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Hammer className="h-4 w-4" /> Material direction</div>
              <h2 className="mt-4 text-[44px] font-bold leading-[0.95] tracking-[-0.065em] sm:text-[58px]" style={{ fontFamily: "Georgia, serif" }}>Choose the tone<br /><em className="font-normal text-[#c8763b]">it leaves behind.</em></h2>
              <p className="mt-5 max-w-md text-[14px] leading-6 text-[#77736b]">We will refine the exact coating and hardware after a site visit. For now, pick the feeling you want to come home to.</p>
              <div className="mt-12 divide-y divide-[#d8d0c2] border-y border-[#d8d0c2]">
                {finishes.map((item) => (
                  <button key={item.id} onClick={() => setFinishId(item.id)} className={`flex w-full items-center gap-5 py-5 text-left transition-colors hover:bg-[#e7e1d6] ${finishId === item.id ? "bg-[#e7e1d6]" : ""}`}>
                    <span className="h-14 w-14 shrink-0 border-4 border-[#f5f1e9] shadow-[0_0_0_1px_#c8bfb0]" style={{ backgroundColor: item.color }} />
                    <span className="flex-1"><span className="block text-[19px] font-bold" style={{ fontFamily: "Georgia, serif" }}>{item.title}</span><span className="mt-1 block text-[11px] uppercase tracking-[0.15em] text-[#898276]">{item.detail}</span></span>
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full border ${finishId === item.id ? "border-[#dc9150] bg-[#dc9150] text-[#252722]" : "border-[#c9bfae]"}`}>{finishId === item.id && <Check className="h-4 w-4" />}</span>
                  </button>
                ))}
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="flex gap-3 border border-[#d8d0c2] bg-[#e7e1d6] p-4"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#c8763b]" /><div><div className="text-[10px] font-bold uppercase tracking-[0.14em]">Built for Florida</div><p className="mt-1 text-[11px] leading-4 text-[#77736b]">Finishes are selected for sun, salt air, and storm season.</p></div></div>
                <div className="flex gap-3 border border-[#d8d0c2] bg-[#e7e1d6] p-4"><Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#c8763b]" /><div><div className="text-[10px] font-bold uppercase tracking-[0.14em]">Measured, not guessed</div><p className="mt-1 text-[11px] leading-4 text-[#77736b]">The final number comes after we see the opening.</p></div></div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="mt-12 max-w-3xl animate-[fadein_.35s_ease-out]">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]"><Sparkles className="h-4 w-4" /> A little context</div>
              <h2 className="mt-4 text-[44px] font-bold leading-[0.95] tracking-[-0.065em] sm:text-[58px]" style={{ fontFamily: "Georgia, serif" }}>Who are we<br /><em className="font-normal text-[#c8763b]">making this for?</em></h2>
              <div className="mt-10 grid gap-3 sm:grid-cols-3">
                {contexts.map((item) => (
                  <button key={item.id} onClick={() => setContextId(item.id)} className={`border p-5 text-left transition-all ${contextId === item.id ? "border-[#dc9150] bg-[#f5f1e9] shadow-[5px_5px_0_#dca56f]" : "border-[#d5ccbe] bg-[#e7e1d6] hover:border-[#b6a993]"}`}>
                    <span className="text-[25px] text-[#c8763b]" style={{ fontFamily: "Georgia, serif" }}>{item.icon}</span>
                    <span className="mt-6 block text-[17px] font-bold" style={{ fontFamily: "Georgia, serif" }}>{item.title}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-[#898276]">{item.caption}</span>
                    {contextId === item.id && <span className="mt-5 inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#c8763b]"><Check className="h-3.5 w-3.5" /> Selected</span>}
                  </button>
                ))}
              </div>
              <div className="mt-8 border border-[#d8d0c2] bg-[#e7e1d6] p-5">
                <div className="flex items-center justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#77736b]">How many openings?</div><div className="mt-1 text-[12px] text-[#9b9387]">A rough count helps us plan the conversation.</div></div><div className="flex items-center gap-3"><button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="flex h-8 w-8 items-center justify-center border border-[#c8bfb0] hover:bg-[#f5f1e9]" aria-label="Decrease quantity"><Minus className="h-3.5 w-3.5" /></button><span className="w-5 text-center font-mono text-[14px] font-bold">{quantity}</span><button onClick={() => setQuantity(quantity + 1)} className="flex h-8 w-8 items-center justify-center border border-[#c8bfb0] hover:bg-[#f5f1e9]" aria-label="Increase quantity"><Plus className="h-3.5 w-3.5" /></button></div></div>
              </div>
            </div>
          )}

          <div className="mt-14 flex items-center justify-between border-t border-[#d8d0c2] pt-6">
            <button onClick={back} disabled={step === 1} className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] ${step === 1 ? "invisible" : "text-[#77736b] hover:text-[#242522]"}`}><ArrowLeft className="h-4 w-4" /> Back</button>
            <button onClick={next} className={`flex items-center gap-3 px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.17em] transition-colors ${step === 3 ? "bg-[#dc9150] text-[#252722] hover:bg-[#e6a46a]" : "bg-[#252722] text-[#f5f1e9] hover:bg-[#393b35]"}`}>{step === 3 ? "Review my brief" : "Continue"} <ArrowRight className="h-4 w-4" /></button>
          </div>
        </section>

        <aside className="border-t border-[#d8d0c2] bg-[#252722] text-[#f3eee4] lg:border-l lg:border-t-0">
          <div className="flex h-full flex-col p-6 sm:p-8 lg:p-9">
            <div className="flex items-center justify-between"><div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#df9353]">Live brief</div><div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.15em] text-[#9d9a8e]"><span className="h-1.5 w-1.5 rounded-full bg-[#7ca06a]" /> Saving as you go</div></div>
            <div className="mt-9 overflow-hidden border border-[#484a42] bg-[#31332e]">
              <img src={project.image} alt={`${project.title} preview`} className="h-[150px] w-full object-cover opacity-90 sm:h-[190px]" />
              <div className="p-5"><div className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#df9353]">{project.number} / {project.title}</div><div className="mt-2 text-[25px] font-bold leading-[0.98]" style={{ fontFamily: "Georgia, serif" }}>{project.title}</div><div className="mt-4 flex items-center gap-2 text-[10px] text-[#aaa89e]"><MapPin className="h-3.5 w-3.5 text-[#df9353]" /> Florida · {context.title}</div></div>
            </div>
            <div className="mt-7 space-y-4 border-t border-[#42443d] pt-5">
              <div className="flex justify-between text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">Direction</span><span className="font-bold text-[#ece6da]">{finish.title}</span></div>
              <div className="flex justify-between text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">Openings</span><span className="font-bold text-[#ece6da]">{quantity}</span></div>
              <div className="flex justify-between text-[10px] uppercase tracking-[0.14em]"><span className="text-[#96968b]">Starting range</span><span className="font-bold text-[#df9353]">{project.range}</span></div>
            </div>
            {!submitted ? (
              <div className="mt-auto pt-10">
                <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#df9353]">Send it to the studio</div>
                <div className="space-y-2">
                  <input value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} placeholder="Your name" className="h-11 w-full border border-[#4b4d45] bg-[#31332e] px-3 text-[12px] text-[#f3eee4] outline-none placeholder:text-[#85847a] focus:border-[#df9353]" />
                  <input value={contact.email} onChange={(event) => setContact({ ...contact, email: event.target.value })} placeholder="Email address" type="email" className="h-11 w-full border border-[#4b4d45] bg-[#31332e] px-3 text-[12px] text-[#f3eee4] outline-none placeholder:text-[#85847a] focus:border-[#df9353]" />
                </div>
                <button onClick={submit} className="mt-3 flex h-12 w-full items-center justify-center gap-2 bg-[#dc9150] text-[10px] font-bold uppercase tracking-[0.16em] text-[#252722] transition-colors hover:bg-[#e6a46a]"><Ruler className="h-4 w-4" /> Request measured next step</button>
                <p className="mt-3 text-[9px] leading-4 text-[#85847a]">No sales sequence. Just a useful reply from a person who knows the work.</p>
              </div>
            ) : (
              <div className="mt-auto border border-[#55604e] bg-[#30382e] p-5">
                <CheckCircle2 className="h-6 w-6 text-[#9eb987]" />
                <div className="mt-4 text-[20px] font-bold leading-tight" style={{ fontFamily: "Georgia, serif" }}>Your brief is on our bench.</div>
                <p className="mt-2 text-[11px] leading-5 text-[#b9c3b0]">Thanks, {contact.name}. Mateo will reply to {contact.email} with the next useful question.</p>
                <button onClick={() => { setSubmitted(false); setContact({ name: "", email: "" }); }} className="mt-5 text-[9px] font-bold uppercase tracking-[0.15em] text-[#df9353] hover:underline">Start another brief</button>
              </div>
            )}
            <div className="mt-8 flex items-center justify-between border-t border-[#42443d] pt-5 text-[9px] uppercase tracking-[0.13em] text-[#85847a]"><span>Clearwater, FL</span><span>+1 813 797 2316</span></div>
          </div>
        </aside>
      </div>

      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#252722]/60 p-5" onClick={() => setShowHelp(false)}>
          <div className="w-full max-w-sm border border-[#d8d0c2] bg-[#f5f1e9] p-7 text-[#242522] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between"><div><div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a07c5c]">Studio concierge</div><h2 className="mt-3 text-[28px] font-bold leading-none" style={{ fontFamily: "Georgia, serif" }}>A real person is close.</h2></div><button onClick={() => setShowHelp(false)} aria-label="Close help"><X className="h-5 w-5 text-[#77736b]" /></button></div>
            <p className="mt-5 text-[13px] leading-6 text-[#77736b]">Not sure which path fits? Send a photo or call the studio. We can help you choose before you choose anything.</p>
            <a href="tel:+18137972316" className="mt-6 flex h-12 items-center justify-center gap-2 bg-[#252722] text-[10px] font-bold uppercase tracking-[0.16em] text-[#f5f1e9]">Call the studio <ArrowRight className="h-4 w-4 text-[#df9353]" /></a>
          </div>
        </div>
      )}
      <style>{`@keyframes fadein { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </main>
  );
}

export default ProjectConcierge;
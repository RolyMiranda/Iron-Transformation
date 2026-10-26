import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

const projectTypes = ["Gate", "Railing", "Iron door", "Custom"];

export function CurrentHomeQuote() {
  const [project, setProject] = useState("Railing");
  const [contact, setContact] = useState("call");

  return (
    <main className="min-h-screen bg-background p-5 sm:p-8">
      <form className="relative mx-auto max-w-[560px] border border-[#c87c3e]/30 bg-[#e8e1d7] p-6 pt-8">
        <div className="absolute -top-3 left-4 bg-[#c87c3e] px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-[#211f1b]">
          Tell us about your project
        </div>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">Full name *</span>
              <input className="h-11 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-base" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">Phone number *</span>
              <input className="h-11 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-base" />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">City *</span>
              <input className="h-11 w-full border border-[#d7d0c4] bg-[#f2eee6] px-3 text-base" />
            </label>
            <fieldset>
              <legend className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-[#68645d]">Project type *</legend>
              <div className="grid grid-cols-2 gap-2">
                {projectTypes.map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={project === type}
                    onClick={() => setProject(type)}
                    className={`flex min-h-11 items-center justify-between border px-3 text-left text-[11px] font-bold ${project === type ? "border-[#c87c3e] bg-[#c87c3e] text-[#292a26]" : "border-[#d7d0c4] bg-[#f2eee6] text-[#68645d]"}`}
                  >
                    {type}
                    {project === type && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#292a26]">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#68645d]">How should we contact you?</span>
            {["call", "email"].map((value) => (
              <label key={value} className="flex min-h-10 items-center gap-2">
                <input type="radio" checked={contact === value} onChange={() => setContact(value)} />
                {value === "call" ? "Call" : "Email"}
              </label>
            ))}
          </div>
          <button type="button" className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#292a26] px-4 text-[10px] font-bold uppercase tracking-[0.12em] text-[#f2eee6]">
            Get my free estimate <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
          </button>
        </div>
      </form>
    </main>
  );
}

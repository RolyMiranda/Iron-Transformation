import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Check, Menu, X } from 'lucide-react';

const COLORS = {
  cream: '#f2eee6',
  beige: '#e8e1d7',
  charcoal: '#292a26',
  rust: '#c87c3e',
  gold: '#e5a05e',
  muted: '#68645d',
  border: '#d7d0c4'
};

const DATA = {
  service: "Custom Iron Entry Doors",
  eyebrow: "Iron Doors · Florida",
  accent: "Make the entrance.",
  intro: "Hand-finished iron entry doors designed to the opening, the home, and how it's actually lived in.",
  phone: "(727) 555-0182",
  hours: "Mon–Fri 8 am – 6 pm",
  address: "Clearwater area, FL",
  email: "studio@irontransformation.com",
  stats: [
    ["500+", "Florida installs"],
    ["25+", "Years in the trade"],
    ["4.9/5", "Client rating"],
    ["24 hr", "Typical reply"]
  ],
  features: [
    { title: "Measured to the opening", desc: "Every door is fabricated to the actual rough opening, not an off-the-shelf size." },
    { title: "Security without compromise", desc: "Multi-point locks, tempered glass options, and steel gauge selected for the application." },
    { title: "Hand-finished patinas", desc: "Powder coat, oil-rubbed bronze, or custom patina applied in-house." },
    { title: "One studio, start to finish", desc: "Design, fabrication, finishing, and installation from the same accountable team." }
  ],
  process: [
    { num: "01", title: "Free site visit", desc: "We measure the opening, assess the structure, and understand how the space is used." },
    { num: "02", title: "Clear estimate", desc: "A measured drawing and itemised quote before any commitment." },
    { num: "03", title: "Installation & finish", desc: "Fabricated in our studio, installed cleanly, checked before we leave." }
  ],
  faqs: [
    { q: "Can you match an existing door?", a: "Yes. Send photos and we'll match the pattern, scale, and finish." },
    { q: "How long does fabrication take?", a: "Typically 4–6 weeks from deposit to installation." },
    { q: "Do you offer hurricane-rated options?", a: "Yes. We can specify impact-rated glazing and reinforced frames." }
  ]
};

const IMAGES = {
  hero: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1200&q=80",
  p1: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=1200&q=80",
  p2: "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=800&q=80",
  p3: "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&q=80"
};

export function CinematicLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success'>('idle');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormState('submitting');
    setTimeout(() => setFormState('success'), 1500);
  };

  return (
    <div className="min-h-screen bg-[#292a26] text-[#f2eee6] font-sans overflow-x-hidden selection:bg-[#c87c3e] selection:text-[#f2eee6]">
      
      {/* HEADER */}
      <header className="absolute top-0 left-0 w-full z-50 p-6 md:p-12 flex justify-between items-start mix-blend-difference text-[#f2eee6]">
        <div className="font-serif font-bold text-2xl tracking-tighter uppercase leading-none">
          Iron<br/>Transformation
        </div>
        <div className="hidden md:flex gap-12 text-[10px] uppercase tracking-[0.2em] font-bold">
          <a href="#projects" className="hover:text-[#c87c3e] transition-colors">Projects</a>
          <a href="#process" className="hover:text-[#c87c3e] transition-colors">Process</a>
          <a href="#contact" className="hover:text-[#c87c3e] transition-colors">Consultation</a>
        </div>
        <button className="md:hidden">
          <Menu className="w-6 h-6" />
        </button>
      </header>

      {/* HERO */}
      <section className="relative h-[100svh] w-full flex items-end justify-center pb-12 md:pb-24">
        <div className="absolute inset-0 z-0">
          <img 
            src={IMAGES.hero} 
            alt="Custom iron entry door" 
            className="w-full h-full object-cover object-center scale-105 animate-[imageScale_20s_ease-in-out_infinite_alternate]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#292a26] via-[#292a26]/40 to-transparent mix-blend-multiply" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#292a26] via-transparent to-transparent opacity-90" />
        </div>
        
        <div className="relative z-10 w-full px-6 md:px-12 flex flex-col items-center text-center">
          <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] mb-6">
            {DATA.eyebrow}
          </p>
          <h1 className="font-serif font-bold text-[14vw] md:text-[11vw] leading-[0.8] tracking-[-0.03em] w-full uppercase">
            Make the <br /> Entrance
          </h1>
          <p className="max-w-xl mx-auto text-lg md:text-xl text-[#e8e1d7] mt-8 md:mt-12 font-light">
            {DATA.intro}
          </p>
        </div>
      </section>

      {/* STATS */}
      <section className="px-6 md:px-12 py-16 md:py-24 border-b border-[#f2eee6]/10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
          {DATA.stats.map(([val, label], i) => (
            <div key={i} className="flex flex-col gap-2">
              <span className="font-serif text-4xl md:text-5xl text-[#c87c3e]">{val}</span>
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d]">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES (2-COL) */}
      <section className="px-6 md:px-12 py-24 md:py-32">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-16 md:gap-24">
            <div>
              <h2 className="font-serif text-5xl md:text-7xl leading-tight tracking-tight mb-8">
                Designed to the <i className="text-[#68645d] italic">opening</i>.
              </h2>
              <p className="text-[#e8e1d7] text-lg max-w-md font-light leading-relaxed">
                We do not deal in off-the-shelf solutions. Every piece of ironwork is 
                conceived, fabricated, and finished specifically for the home it will inhabit.
              </p>
            </div>
            
            <div className="grid gap-12">
              {DATA.features.map((feat, i) => (
                <div key={i} className="group cursor-default relative pl-6 border-l border-[#68645d]/30 hover:border-[#c87c3e] transition-colors">
                  <h3 className="text-xl font-medium mb-3 text-[#f2eee6] group-hover:text-[#c87c3e] transition-colors">
                    {feat.title}
                  </h3>
                  <p className="text-[#68645d] leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PROJECTS GALLERY */}
      <section id="projects" className="py-24 w-full">
        <div className="px-6 md:px-12 mb-12 flex justify-between items-end">
          <h2 className="font-serif text-5xl md:text-7xl tracking-tight">Recent Work</h2>
          <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] hidden md:block">Selected Projects</span>
        </div>
        
        <div className="w-full flex flex-col">
          {/* Featured Full Row */}
          <div className="group relative w-full h-[60vh] md:h-[80vh] overflow-hidden cursor-pointer">
            <img src={IMAGES.p1} alt="Project 1" className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
            <div className="absolute inset-0 bg-[#292a26]/20 transition-opacity duration-500 group-hover:bg-[#292a26]/60" />
            <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-12 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] mb-4">Tampa Bay</span>
              <h3 className="font-serif text-4xl md:text-5xl">The Coastal Estate Entry</h3>
            </div>
          </div>
          
          {/* 2-Col Tight Row */}
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="group relative h-[50vh] md:h-[60vh] overflow-hidden cursor-pointer">
              <img src={IMAGES.p2} alt="Project 2" className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
              <div className="absolute inset-0 bg-[#292a26]/20 transition-opacity duration-500 group-hover:bg-[#292a26]/60" />
              <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-12 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] mb-4">Clearwater</span>
                <h3 className="font-serif text-3xl">Arched Double Doors</h3>
              </div>
            </div>
            <div className="group relative h-[50vh] md:h-[60vh] overflow-hidden cursor-pointer">
              <img src={IMAGES.p3} alt="Project 3" className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" />
              <div className="absolute inset-0 bg-[#292a26]/20 transition-opacity duration-500 group-hover:bg-[#292a26]/60" />
              <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-12 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] mb-4">St. Petersburg</span>
                <h3 className="font-serif text-3xl">Modern Geometric Steel</h3>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section id="process" className="px-6 md:px-12 py-24 md:py-32 border-t border-[#f2eee6]/10">
        <h2 className="font-serif text-5xl md:text-7xl tracking-tight mb-24 text-center">How we work</h2>
        <div className="grid md:grid-cols-3 gap-12 max-w-7xl mx-auto">
          {DATA.process.map((step, i) => (
            <div key={i} className="relative group">
              <div className="absolute -top-12 -left-6 text-[120px] font-serif font-bold text-[#c87c3e]/10 select-none group-hover:text-[#c87c3e]/20 transition-colors duration-500">
                {step.num}
              </div>
              <div className="relative z-10 pt-10 border-t border-[#f2eee6]/20">
                <h3 className="text-2xl font-serif mb-4 text-[#f2eee6]">{step.title}</h3>
                <p className="text-[#68645d] leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TWO COLUMNS: FAQ + FORM */}
      <section id="contact" className="px-6 md:px-12 py-24 md:py-32 border-t border-[#f2eee6]/10">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-24">
          
          {/* FAQ */}
          <div>
            <h2 className="font-serif text-5xl md:text-6xl tracking-tight mb-12">Details</h2>
            <div className="flex flex-col gap-2 border-t border-[#f2eee6]/10">
              {DATA.faqs.map((faq, i) => (
                <div key={i} className="border-b border-[#f2eee6]/10">
                  <button 
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full py-6 flex justify-between items-center text-left hover:text-[#c87c3e] transition-colors"
                  >
                    <span className="text-lg font-medium pr-8">{faq.q}</span>
                    <ChevronDown className={`w-5 h-5 flex-shrink-0 transition-transform duration-300 text-[#68645d] ${openFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  <div className={`overflow-hidden transition-all duration-500 ${openFaq === i ? 'max-h-40 pb-6 opacity-100' : 'max-h-0 opacity-0'}`}>
                    <p className="text-[#68645d] leading-relaxed">{faq.a}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-16 flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d]">Studio</span>
                <span className="text-[#e8e1d7]">{DATA.address}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d]">Direct</span>
                <span className="text-[#e8e1d7]">{DATA.phone}</span>
                <span className="text-[#e8e1d7]">{DATA.email}</span>
              </div>
            </div>
          </div>

          {/* FORM */}
          <div>
            <div className="bg-[#1f201d] p-8 md:p-12 border border-[#f2eee6]/5">
              <h2 className="font-serif text-4xl mb-2">Start a project</h2>
              <p className="text-[#68645d] mb-10">Tell us about your opening. We typically reply within 24 hours.</p>
              
              {formState === 'success' ? (
                <div className="h-[400px] flex flex-col items-center justify-center text-center space-y-6 animate-in fade-in zoom-in duration-500">
                  <div className="w-16 h-16 rounded-full bg-[#c87c3e]/20 flex items-center justify-center">
                    <Check className="w-8 h-8 text-[#c87c3e]" />
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl mb-2">Request Received</h3>
                    <p className="text-[#68645d]">We will review your details and contact you shortly to schedule a site visit.</p>
                  </div>
                  <button 
                    onClick={() => setFormState('idle')}
                    className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#c87c3e] hover:text-[#e5a05e] transition-colors mt-4"
                  >
                    Send another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="flex flex-col gap-8">
                  <div className="flex flex-col gap-2 relative group">
                    <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d] group-focus-within:text-[#c87c3e] transition-colors">Name</label>
                    <input 
                      required
                      type="text" 
                      className="bg-transparent border-b border-[#f2eee6]/20 py-2 outline-none focus:border-[#c87c3e] text-[#f2eee6] transition-colors rounded-none placeholder:text-[#68645d]"
                      placeholder="John Doe"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-8">
                    <div className="flex flex-col gap-2 relative group">
                      <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d] group-focus-within:text-[#c87c3e] transition-colors">Phone</label>
                      <input 
                        required
                        type="tel" 
                        className="bg-transparent border-b border-[#f2eee6]/20 py-2 outline-none focus:border-[#c87c3e] text-[#f2eee6] transition-colors rounded-none placeholder:text-[#68645d]"
                        placeholder="(727) 555-0182"
                      />
                    </div>
                    <div className="flex flex-col gap-2 relative group">
                      <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d] group-focus-within:text-[#c87c3e] transition-colors">Email</label>
                      <input 
                        required
                        type="email" 
                        className="bg-transparent border-b border-[#f2eee6]/20 py-2 outline-none focus:border-[#c87c3e] text-[#f2eee6] transition-colors rounded-none placeholder:text-[#68645d]"
                        placeholder="john@example.com"
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 relative group">
                    <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#68645d] group-focus-within:text-[#c87c3e] transition-colors">Project Details</label>
                    <textarea 
                      required
                      rows={4}
                      className="bg-transparent border-b border-[#f2eee6]/20 py-2 outline-none focus:border-[#c87c3e] text-[#f2eee6] transition-colors resize-none rounded-none placeholder:text-[#68645d]"
                      placeholder="Tell us about the opening dimensions, style preferences, and timeframe..."
                    />
                  </div>
                  
                  <button 
                    type="submit"
                    disabled={formState === 'submitting'}
                    className="mt-4 w-full bg-[#c87c3e] hover:bg-[#b06a30] text-[#f2eee6] py-5 text-sm uppercase tracking-[0.1em] font-bold transition-all disabled:opacity-70 flex items-center justify-center gap-2"
                  >
                    {formState === 'submitting' ? 'Submitting...' : 'Request Consultation'}
                    {!formState && <ArrowRight className="w-4 h-4" />}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA BAR */}
      <section className="bg-[#1f201d] py-32 md:py-48 px-6 md:px-12 text-center border-t border-[#f2eee6]/5">
        <h2 className="font-serif text-6xl md:text-[8vw] leading-[0.9] tracking-tight uppercase mb-12">
          Secure <br/> Your Opening
        </h2>
        <button 
          onClick={() => {
            const el = document.getElementById('contact');
            el?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-4 bg-[#c87c3e] hover:bg-[#b06a30] text-[#f2eee6] px-10 py-5 rounded-full text-sm uppercase tracking-[0.1em] font-bold transition-transform hover:scale-105"
        >
          Begin Design Process
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* FOOTER */}
      <footer className="px-6 md:px-12 py-12 flex flex-col md:flex-row justify-between items-center gap-6 border-t border-[#f2eee6]/10 text-[#68645d] text-sm">
        <div>&copy; {new Date().getFullYear()} Iron Transformation. All rights reserved.</div>
        <div className="flex gap-6">
          <a href="#" className="hover:text-[#c87c3e] transition-colors">Instagram</a>
          <a href="#" className="hover:text-[#c87c3e] transition-colors">Pinterest</a>
          <a href="#" className="hover:text-[#c87c3e] transition-colors">Houzz</a>
        </div>
      </footer>

      {/* Image keyframes for subtle hero zoom */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes imageScale {
          0% { transform: scale(1); }
          100% { transform: scale(1.1); }
        }
      `}} />
    </div>
  );
}

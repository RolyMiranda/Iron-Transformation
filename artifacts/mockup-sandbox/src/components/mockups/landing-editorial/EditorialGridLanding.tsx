import React, { useState } from 'react';
import { Plus, Minus } from 'lucide-react';

export function EditorialGridLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const faqs = [
    { q: "Can you match an existing door?", a: "Yes. Send photos and we'll match the pattern, scale, and finish." },
    { q: "How long does fabrication take?", a: "Typically 4–6 weeks from deposit to installation." },
    { q: "Do you offer hurricane-rated options?", a: "Yes. We can specify impact-rated glazing and reinforced frames." }
  ];

  return (
    <div className="w-full bg-[#f2eee6] min-h-screen text-[#292a26] font-sans selection:bg-[#c87c3e] selection:text-[#f2eee6]">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex flex-col md:flex-row overflow-hidden">
        {/* Left: 40% Typography */}
        <div className="w-full md:w-[45%] lg:w-[40%] flex flex-col justify-center px-8 md:px-12 lg:px-20 py-20 z-10">
          <div className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d] mb-12">
            Iron Doors · Florida
          </div>
          
          <div className="relative">
            <h1 
              className="text-[#292a26] uppercase leading-[0.9] tracking-[-0.06em] mb-8"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 'clamp(64px, 8vw, 120px)' }}
            >
              Make<br/>The<br/>Entrance.
            </h1>
            <div className="w-full h-px bg-[#292a26] mb-8"></div>
          </div>
          
          <p className="text-[#68645d] text-lg max-w-sm mb-12 leading-relaxed">
            Hand-finished iron entry doors designed to the opening, the home, and how it's actually lived in.
          </p>
          
          <div className="flex flex-wrap gap-4">
            <button className="bg-[#c87c3e] text-[#f2eee6] px-8 py-4 text-sm font-bold tracking-wider uppercase transition-colors hover:bg-[#a86530]">
              Request Estimate
            </button>
            <button className="border border-[#292a26] text-[#292a26] px-8 py-4 text-sm font-bold tracking-wider uppercase transition-colors hover:bg-[#292a26] hover:text-[#f2eee6]">
              View Projects
            </button>
          </div>
        </div>
        
        {/* Right: 60% Image */}
        <div className="w-full md:w-[55%] lg:w-[60%] relative p-4 md:p-8 md:pl-0 h-[60vh] md:h-auto">
          <div className="w-full h-full relative group">
            {/* 16px inset rust border frame */}
            <div className="absolute inset-4 border border-[#c87c3e] z-10 pointer-events-none transition-transform duration-700 group-hover:scale-[0.98]"></div>
            <img 
              src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1200&q=80" 
              alt="Custom Iron Entry Doors"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative py-24 px-8 md:px-12 lg:px-20 border-t border-[#d7d0c4]">
        <div className="absolute top-8 right-12 lg:right-20 text-[#e8e1d7] italic pointer-events-none select-none" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 'clamp(120px, 15vw, 240px)', lineHeight: '0.8', zIndex: 0 }}>
          01
        </div>
        
        <div className="max-w-7xl mx-auto relative z-10 pt-16 lg:pt-24">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-16">
            {[
              { num: '01', title: 'Measured to the opening', desc: 'Every door is fabricated to the actual rough opening, not an off-the-shelf size.' },
              { num: '02', title: 'Security without compromise', desc: 'Multi-point locks, tempered glass options, and steel gauge selected for the application.' },
              { num: '03', title: 'Hand-finished patinas', desc: 'Powder coat, oil-rubbed bronze, or custom patina applied in-house.' },
              { num: '04', title: 'One studio, start to finish', desc: 'Design, fabrication, finishing, and installation from the same accountable team.' }
            ].map((feat, i) => (
              <div key={i} className="pt-6 border-t border-[#292a26] flex flex-col gap-4">
                <div className="text-[#c87c3e]/60 text-5xl mb-2" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                  {feat.num}
                </div>
                <h3 className="text-[#292a26] font-bold text-sm uppercase tracking-wider">{feat.title}</h3>
                <p className="text-[#68645d] text-sm leading-relaxed pr-4">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Projects Gallery Section */}
      <section className="relative py-24 px-4 md:px-12 lg:px-20">
        <div className="absolute top-8 right-12 lg:right-20 text-[#e8e1d7] italic pointer-events-none select-none" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 'clamp(120px, 15vw, 240px)', lineHeight: '0.8', zIndex: 0 }}>
          02
        </div>
        
        <div className="max-w-7xl mx-auto relative z-10 pt-16 lg:pt-24">
          <div className="flex flex-col lg:flex-row gap-4 h-auto lg:h-[800px]">
            {/* Featured Left */}
            <div className="w-full lg:w-2/3 h-[500px] lg:h-full flex flex-col group cursor-pointer">
              <div className="flex-grow overflow-hidden relative bg-[#e8e1d7]">
                <img 
                  src="https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=1200&q=80" 
                  alt="The Coastal Estate" 
                  className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                />
              </div>
              <div className="mt-4 flex justify-between items-center uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d]">
                <span className="text-[#292a26] group-hover:text-[#c87c3e] transition-colors">The Coastal Estate</span>
                <span>Sarasota, FL</span>
              </div>
            </div>
            
            {/* Stacked Right */}
            <div className="w-full lg:w-1/3 flex flex-col gap-4 h-full">
              <div className="h-[400px] lg:h-[calc(50%-8px)] flex flex-col group cursor-pointer">
                <div className="flex-grow overflow-hidden relative bg-[#e8e1d7]">
                  <img 
                    src="https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=800&q=80" 
                    alt="Modern Renaissance" 
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                  />
                </div>
                <div className="mt-4 flex justify-between items-center uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d]">
                  <span className="text-[#292a26] group-hover:text-[#c87c3e] transition-colors">Modern Renaissance</span>
                  <span>Tampa, FL</span>
                </div>
              </div>
              
              <div className="h-[400px] lg:h-[calc(50%-8px)] flex flex-col group cursor-pointer">
                <div className="flex-grow overflow-hidden relative bg-[#e8e1d7]">
                  <img 
                    src="https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&q=80" 
                    alt="Courtyard Entry" 
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                  />
                </div>
                <div className="mt-4 flex justify-between items-center uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d]">
                  <span className="text-[#292a26] group-hover:text-[#c87c3e] transition-colors">Courtyard Entry</span>
                  <span>Clearwater, FL</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section className="relative py-24 px-8 md:px-12 lg:px-20 border-t border-[#d7d0c4]">
        <div className="absolute top-8 right-12 lg:right-20 text-[#e8e1d7] italic pointer-events-none select-none" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 'clamp(120px, 15vw, 240px)', lineHeight: '0.8', zIndex: 0 }}>
          03
        </div>
        
        <div className="max-w-4xl mx-auto relative z-10 pt-16 lg:pt-24">
          <div className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d] mb-16">The Process</div>
          
          <div className="flex flex-col">
            {[
              { num: '01', title: 'Free site visit', desc: 'We measure the opening, assess the structure, and understand how the space is used.' },
              { num: '02', title: 'Clear estimate', desc: 'A measured drawing and itemised quote before any commitment.' },
              { num: '03', title: 'Installation & finish', desc: 'Fabricated in our studio, installed cleanly, checked before we leave.' }
            ].map((step, i) => (
              <div key={i} className="flex flex-col md:flex-row items-start md:items-baseline gap-4 md:gap-12 py-10 border-t border-[#292a26] group">
                <div className="text-[#c87c3e] text-5xl md:text-6xl transition-transform origin-left group-hover:scale-110" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
                  {step.num}
                </div>
                <div className="w-48 flex-shrink-0 mt-2 md:mt-0">
                  <h3 className="text-[#292a26] font-bold text-sm uppercase tracking-wider">{step.title}</h3>
                </div>
                <div className="flex-grow mt-2 md:mt-0">
                  <p className="text-[#68645d] text-base leading-relaxed md:max-w-md">{step.desc}</p>
                </div>
              </div>
            ))}
            <div className="border-t border-[#292a26]"></div>
          </div>
        </div>
      </section>

      {/* Lead Form & Contact Section */}
      <section className="relative py-24 px-4 md:px-12 lg:px-20 border-t border-[#d7d0c4]">
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-16 lg:gap-24">
          {/* Contact Sidebar */}
          <div className="w-full lg:w-1/3 flex flex-col">
            <div className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d] mb-12">Studio Details</div>
            
            <div className="flex flex-col gap-10">
              <div>
                <div className="text-[#292a26] font-bold text-sm uppercase tracking-wider mb-2">Location</div>
                <div className="text-[#68645d] text-sm">Clearwater area, FL</div>
              </div>
              <div>
                <div className="text-[#292a26] font-bold text-sm uppercase tracking-wider mb-2">Hours</div>
                <div className="text-[#68645d] text-sm">Mon–Fri 8 am – 6 pm</div>
              </div>
              <div>
                <div className="text-[#292a26] font-bold text-sm uppercase tracking-wider mb-2">Direct</div>
                <div className="text-[#68645d] text-sm hover:text-[#c87c3e] transition-colors cursor-pointer">(727) 555-0182</div>
                <div className="text-[#68645d] text-sm hover:text-[#c87c3e] transition-colors cursor-pointer">studio@irontransformation.com</div>
              </div>
              
              <div className="grid grid-cols-2 gap-8 mt-4 pt-10 border-t border-[#d7d0c4]">
                {[
                  ["500+", "Florida installs"], 
                  ["25+", "Years in the trade"], 
                  ["4.9/5", "Client rating"], 
                  ["24 hr", "Typical reply"]
                ].map((stat, i) => (
                  <div key={i}>
                    <div className="text-[#c87c3e] text-3xl mb-2" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{stat[0]}</div>
                    <div className="uppercase tracking-[0.2em] font-bold text-[9px] text-[#68645d]">{stat[1]}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          {/* Form Panel */}
          <div className="w-full lg:w-2/3 bg-[#ffffff] p-8 md:p-12 lg:p-16 border border-[#d7d0c4] shadow-sm">
            <div className="text-[#292a26] text-3xl md:text-4xl mb-10" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              Request a Consultation
            </div>
            
            <form className="flex flex-col gap-8" onSubmit={(e) => e.preventDefault()}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="flex flex-col gap-2 group">
                  <label className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#292a26] group-focus-within:text-[#c87c3e] transition-colors">First Name</label>
                  <input type="text" className="border-b border-[#d7d0c4] pb-3 bg-transparent focus:outline-none focus:border-[#c87c3e] transition-colors rounded-none text-[#292a26]" />
                </div>
                <div className="flex flex-col gap-2 group">
                  <label className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#292a26] group-focus-within:text-[#c87c3e] transition-colors">Last Name</label>
                  <input type="text" className="border-b border-[#d7d0c4] pb-3 bg-transparent focus:outline-none focus:border-[#c87c3e] transition-colors rounded-none text-[#292a26]" />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="flex flex-col gap-2 group">
                  <label className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#292a26] group-focus-within:text-[#c87c3e] transition-colors">Email</label>
                  <input type="email" className="border-b border-[#d7d0c4] pb-3 bg-transparent focus:outline-none focus:border-[#c87c3e] transition-colors rounded-none text-[#292a26]" />
                </div>
                <div className="flex flex-col gap-2 group">
                  <label className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#292a26] group-focus-within:text-[#c87c3e] transition-colors">Phone</label>
                  <input type="tel" className="border-b border-[#d7d0c4] pb-3 bg-transparent focus:outline-none focus:border-[#c87c3e] transition-colors rounded-none text-[#292a26]" />
                </div>
              </div>
              
              <div className="flex flex-col gap-2 mt-4 group">
                <label className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#292a26] group-focus-within:text-[#c87c3e] transition-colors">Project Details</label>
                <textarea rows={4} className="border-b border-[#d7d0c4] pb-3 bg-transparent focus:outline-none focus:border-[#c87c3e] transition-colors resize-none rounded-none placeholder:text-[#d7d0c4] text-[#292a26]" placeholder="Tell us about the opening and your timeline..."></textarea>
              </div>
              
              <button className="bg-[#c87c3e] text-[#f2eee6] w-full py-5 mt-6 text-sm font-bold tracking-wider uppercase transition-colors hover:bg-[#a86530]">
                Send Inquiry
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="relative py-24 px-8 md:px-12 lg:px-20 border-t border-[#d7d0c4]">
        <div className="max-w-3xl mx-auto">
          <div className="uppercase tracking-[0.2em] font-bold text-[10px] text-[#68645d] mb-12 text-center">Frequently Asked Questions</div>
          
          <div className="flex flex-col border-t border-[#292a26]">
            {faqs.map((faq, i) => (
              <div key={i} className="border-b border-[#d7d0c4]">
                <button 
                  className="w-full py-8 flex justify-between items-center text-left focus:outline-none group"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span className="text-[#292a26] font-bold text-lg md:text-xl pr-8 group-hover:text-[#c87c3e] transition-colors">{faq.q}</span>
                  <span className="text-[#c87c3e] flex-shrink-0 bg-[#e8e1d7] p-2 rounded-full group-hover:bg-[#d7d0c4] transition-colors">
                    {openFaq === i ? <Minus size={18} strokeWidth={2.5} /> : <Plus size={18} strokeWidth={2.5} />}
                  </span>
                </button>
                <div 
                  className={`overflow-hidden transition-all duration-400 ease-in-out ${openFaq === i ? 'max-h-40 pb-8 opacity-100' : 'max-h-0 opacity-0'}`}
                >
                  <p className="text-[#68645d] text-base leading-relaxed md:w-5/6">{faq.a}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Band */}
      <section className="relative py-32 px-8 md:px-12 lg:px-20 border-t border-[#292a26] bg-[#f2eee6]">
        <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
          <h2 className="text-[#292a26] italic mb-12" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 'clamp(48px, 6vw, 72px)' }}>
            Built for the opening.
          </h2>
          <div className="flex items-center gap-8">
            <a href="#" className="uppercase tracking-[0.2em] font-bold text-[11px] text-[#c87c3e] hover:text-[#a86530] transition-colors border-b border-transparent hover:border-[#c87c3e] pb-1">
              Start Project
            </a>
            <div className="w-1.5 h-1.5 rounded-full bg-[#d7d0c4]"></div>
            <a href="#" className="uppercase tracking-[0.2em] font-bold text-[11px] text-[#c87c3e] hover:text-[#a86530] transition-colors border-b border-transparent hover:border-[#c87c3e] pb-1">
              View Gallery
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

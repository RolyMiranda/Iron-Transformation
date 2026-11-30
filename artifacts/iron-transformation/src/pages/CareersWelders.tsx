import { useState } from "react";
import { Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowRight, Check, HardHat, Info, Loader2, ChevronLeft } from "lucide-react";
import { useCreateWelderApplication } from "@workspace/api-client-react";

const applicationSchema = z.object({
  name: z.string().min(2, "Name is required / Nombre es requerido"),
  email: z.string().email("Valid email required / Correo válido es requerido"),
  phone: z.string().min(10, "Valid phone required / Teléfono válido es requerido"),
  city: z.string().min(2, "City is required / Ciudad es requerida"),
  yearsExperience: z.coerce.number().min(0, "Experience required / Experiencia requerida").max(60, "Enter 60 or less / Ingresa 60 o menos"),
  migExperience: z.boolean(),
  electrostaticExperience: z.boolean(),
  gatesAndRailingsExperience: z.boolean(),
  availability: z.string().min(2, "Availability required / Disponibilidad requerida"),
  message: z.string().optional(),
  website: z.string().optional(), // honeypot
});

type FormValues = z.infer<typeof applicationSchema>;

export default function CareersWelders() {
  const [success, setSuccess] = useState(false);
  const createApplication = useCreateWelderApplication();
  
  const form = useForm<FormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      name: "", email: "", phone: "", city: "",
      yearsExperience: "" as any,
      migExperience: false, electrostaticExperience: false, gatesAndRailingsExperience: false,
      availability: "", message: "", website: ""
    }
  });

  const onSubmit = (data: FormValues) => {
    if (data.website) return; // Honeypot triggered
    
    createApplication.mutate({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        city: data.city,
        yearsExperience: Number(data.yearsExperience),
        migExperience: data.migExperience,
        electrostaticExperience: data.electrostaticExperience,
        gatesAndRailingsExperience: data.gatesAndRailingsExperience,
        availability: data.availability,
        message: data.message,
        website: data.website
      }
    }, {
      onSuccess: () => {
        setSuccess(true);
      },
      onError: () => {
        alert("There was an error submitting your application. Please try again or contact us directly. / Hubo un error al enviar tu aplicación. Por favor intenta de nuevo o contáctanos.");
      }
    });
  };

  return (
    <div className="w-full bg-[#f2eee6] text-[#292a26] min-h-[100dvh]">
      <div className="border-b border-[#d7d0c4] bg-[#292a26] text-[#f2eee6] px-5 py-8 sm:px-12 sm:py-16">
        <div className="mx-auto max-w-[1200px]">
          <Link href="/" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#e5a05e] transition-colors hover:text-[#c87c3e]">
            <ChevronLeft className="h-3 w-3" /> Back to Studio
          </Link>
          <h1 className="mt-8 text-[42px] font-semibold leading-[0.9] tracking-[-0.04em] sm:text-[64px]" style={{ fontFamily: "Georgia, serif" }}>
            Careers: Custom Iron Welders
            <br />
            <span className="text-[#c87c3e] text-[32px] sm:text-[48px] block mt-2">MIG & Electrostatic Specialists</span>
          </h1>
          <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-[#d7d0c4]">
            Iron Transformation is a premier custom fabrication studio in Tampa Bay. We build high-end gates, railings, and iron doors where precision and craft matter. We are looking for experienced tradespeople who take pride in their work.
            <br /><br />
            Buscamos soldadores con experiencia en herrería a medida. Si te enorgullece tu trabajo y buscas un taller serio en el área de Tampa o alrededores, aplica a continuación.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-12 sm:py-20 grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-12 lg:gap-24">
        
        <div>
          {success ? (
            <div className="border border-[#c87c3e]/30 bg-[#e8e1d7] p-8 text-center sm:p-12">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#c87c3e]/10">
                <Check className="h-8 w-8 text-[#c87c3e]" />
              </div>
              <h2 className="mt-6 text-2xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>Application Received / Aplicación Recibida</h2>
              <p className="mt-4 text-sm text-[#68645d] max-w-md mx-auto">
                Thank you for applying. If your experience matches our needs, our shop manager will contact you soon.
                <br /><br />
                Gracias por aplicar. Si tu experiencia coincide con lo que buscamos, el gerente del taller te contactará pronto.
              </p>
              <Link href="/" className="mt-8 mx-auto inline-flex h-12 items-center justify-center gap-3 bg-[#292a26] px-8 text-[10px] font-bold uppercase tracking-[0.17em] text-[#f2eee6] transition-colors hover:bg-[#41423c]">
                Return Home <ArrowRight className="h-4 w-4 text-[#e5a05e]" />
              </Link>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-8">
              {/* Honeypot */}
              <div className="absolute left-[-9999px] top-[-9999px] opacity-0" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input type="text" id="website" tabIndex={-1} autoComplete="off" {...form.register("website")} />
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="name" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Full Name / Nombre Completo *</label>
                  <input id="name" type="text" {...form.register("name")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                  {form.formState.errors.name && <span className="text-xs text-red-600">{form.formState.errors.name.message}</span>}
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="email" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Email / Correo Electrónico *</label>
                  <input id="email" type="email" {...form.register("email")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                  {form.formState.errors.email && <span className="text-xs text-red-600">{form.formState.errors.email.message}</span>}
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="phone" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Phone / Teléfono *</label>
                  <input id="phone" type="tel" {...form.register("phone")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                  {form.formState.errors.phone && <span className="text-xs text-red-600">{form.formState.errors.phone.message}</span>}
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="city" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">City / Ciudad *</label>
                  <input id="city" type="text" placeholder="e.g. Tampa, Clearwater, St. Pete" {...form.register("city")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                  {form.formState.errors.city && <span className="text-xs text-red-600">{form.formState.errors.city.message}</span>}
                </div>
              </div>

              <div className="border-t border-[#d7d0c4] pt-8">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d] mb-6">Skills & Experience / Habilidades y Experiencia</p>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="yearsExperience" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Years of Experience / Años *</label>
                    <input id="yearsExperience" type="number" min="0" max="60" {...form.register("yearsExperience")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                    {form.formState.errors.yearsExperience && <span className="text-xs text-red-600">{form.formState.errors.yearsExperience.message}</span>}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="availability" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Availability / Disponibilidad *</label>
                    <input id="availability" type="text" placeholder="e.g. Immediate / 2 weeks" {...form.register("availability")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none" />
                    {form.formState.errors.availability && <span className="text-xs text-red-600">{form.formState.errors.availability.message}</span>}
                  </div>
                </div>

                <div className="flex flex-col gap-5 mt-8">
                  <label className="flex items-start gap-4 cursor-pointer group">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#d7d0c4] bg-white transition-colors group-hover:border-[#c87c3e]">
                      <input type="checkbox" {...form.register("migExperience")} className="peer sr-only" />
                      <Check className="h-3.5 w-3.5 text-transparent peer-checked:text-[#c87c3e]" />
                    </div>
                    <span className="text-sm leading-snug">I have strong MIG welding experience <br/><span className="text-[#68645d] text-xs">Tengo experiencia sólida en soldadura MIG.</span></span>
                  </label>
                  
                  <label className="flex items-start gap-4 cursor-pointer group">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#d7d0c4] bg-white transition-colors group-hover:border-[#c87c3e]">
                      <input type="checkbox" {...form.register("electrostaticExperience")} className="peer sr-only" />
                      <Check className="h-3.5 w-3.5 text-transparent peer-checked:text-[#c87c3e]" />
                    </div>
                    <span className="text-sm leading-snug">I have electrostatic or powder-coating prep experience <br/><span className="text-[#68645d] text-xs">Tengo experiencia en pintura electrostática o preparación para powder-coat.</span></span>
                  </label>
                  
                  <label className="flex items-start gap-4 cursor-pointer group">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border border-[#d7d0c4] bg-white transition-colors group-hover:border-[#c87c3e]">
                      <input type="checkbox" {...form.register("gatesAndRailingsExperience")} className="peer sr-only" />
                      <Check className="h-3.5 w-3.5 text-transparent peer-checked:text-[#c87c3e]" />
                    </div>
                    <span className="text-sm leading-snug">I have built custom gates, railings, or iron doors <br/><span className="text-[#68645d] text-xs">He fabricado portones, barandales o puertas de hierro a medida.</span></span>
                  </label>
                </div>
              </div>

              <div className="border-t border-[#d7d0c4] pt-8">
                <div className="flex flex-col gap-2">
                  <label htmlFor="message" className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#68645d]">Additional Note / Nota Adicional (Optional)</label>
                  <textarea id="message" rows={4} {...form.register("message")} className="border border-[#d7d0c4] bg-transparent px-4 py-3 text-sm focus:border-[#c87c3e] focus:outline-none resize-none" placeholder="Tell us about a specific project you are proud of... / Cuéntanos sobre algún proyecto del que estés orgulloso..." />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  disabled={createApplication.isPending}
                  className="group flex h-12 w-full items-center justify-center gap-3 bg-[#292a26] px-8 text-[10px] font-bold uppercase tracking-[0.17em] text-[#f2eee6] transition-colors hover:bg-[#41423c] disabled:opacity-70 sm:w-auto"
                >
                  {createApplication.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Application / Enviar"} 
                  {!createApplication.isPending && <ArrowRight className="h-4 w-4 text-[#e5a05e] transition-transform group-hover:translate-x-1" />}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex flex-col gap-8 border-t border-[#d7d0c4] pt-12 lg:border-t-0 lg:border-l lg:pl-12 lg:pt-0">
          <div>
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27250]">
              <HardHat className="h-4 w-4" />
              Shop Standards
            </div>
            <h3 className="mt-4 text-xl font-semibold" style={{ fontFamily: "Georgia, serif" }}>What we look for</h3>
            <ul className="mt-6 space-y-5 text-sm text-[#68645d]">
              <li className="flex gap-4">
                <Check className="h-4 w-4 shrink-0 text-[#c87c3e] mt-0.5" />
                <span>Deep knowledge of MIG welding for solid iron and aluminum, ensuring structural integrity and clean joints.</span>
              </li>
              <li className="flex gap-4">
                <Check className="h-4 w-4 shrink-0 text-[#c87c3e] mt-0.5" />
                <span>Ability to read measurements accurately and fabricate strictly to approved technical specifications.</span>
              </li>
              <li className="flex gap-4">
                <Check className="h-4 w-4 shrink-0 text-[#c87c3e] mt-0.5" />
                <span>Attention to finishing: meticulous weld grinding, slag removal, and preparation for electrostatic processes.</span>
              </li>
            </ul>
          </div>
          
          <div className="bg-[#e8e1d7] p-6 border border-[#c87c3e]/30">
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a27250]">
              <Info className="h-4 w-4" />
              Hiring Process
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#68645d]">
              We review applications weekly. If your skills match our current fabrication needs, our manager will invite you to the shop for a paid welding test to see your craft firsthand.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

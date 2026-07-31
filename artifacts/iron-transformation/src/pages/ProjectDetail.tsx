import { useParams, Link } from "wouter";
import { useGetPortfolioProject } from "@workspace/api-client-react";
import { ArrowLeft, MapPin, Hammer, Quote as QuoteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isLoading } = useGetPortfolioProject(Number(id), { query: { enabled: !!id } });

  if (isLoading) {
    return <div className="min-h-screen bg-background pt-32 px-6"><div className="container mx-auto animate-pulse h-96 bg-card border border-border"></div></div>;
  }

  if (!project) {
    return <div className="min-h-screen bg-background pt-32 px-6 text-center text-muted-foreground"><p>Project not found.</p></div>;
  }

  return (
    <div className="pt-32 pb-32 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        <Link href="/portfolio" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm uppercase tracking-widest font-bold mb-12">
          <ArrowLeft className="w-4 h-4" /> Back to Work
        </Link>

        {/* Hero */}
        <div className="max-w-4xl mb-16">
          <div className="flex items-center gap-4 text-primary text-sm font-bold uppercase tracking-widest mb-6">
            <span>{project.type}</span>
            <span className="w-1 h-1 bg-primary rounded-full"></span>
            <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {project.city}</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-8 leading-tight">
            {project.title}
          </h1>
          {project.description && (
            <p className="text-xl md:text-2xl text-muted-foreground font-light leading-relaxed">
              {project.description}
            </p>
          )}
        </div>

        {/* Main Imagery */}
        <div className="mb-20">
          {project.afterImages?.[0] ? (
            <div className="w-full aspect-[21/9] bg-card border border-border overflow-hidden">
              <img src={project.afterImages[0]} alt={project.title} className="w-full h-full object-cover" />
            </div>
          ) : (
             <div className="w-full aspect-[21/9] bg-card border border-border flex items-center justify-center text-muted-foreground">No Main Image Available</div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          {/* Details Column */}
          <div className="lg:col-span-1 space-y-12">
            <div className="bg-card border border-border p-8">
              <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-6">Project Specs</h3>
              <div className="space-y-6">
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Style</div>
                  <div className="font-bold text-lg">{project.style}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Material</div>
                  <div className="font-bold text-lg">{project.material}</div>
                </div>
                {project.relatedProductId && (
                  <div className="pt-6 border-t border-border">
                    <div className="text-xs text-muted-foreground uppercase tracking-widest mb-3">Based On</div>
                    <Link href={`/catalog/${project.relatedProductId}`} className="text-primary hover:underline font-bold flex items-center gap-2">
                      View Base Product <ArrowLeft className="w-4 h-4 rotate-180" />
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-primary/10 border border-primary/20 p-8">
              <h3 className="font-display font-bold text-xl uppercase tracking-wide mb-4">Want something similar?</h3>
              <p className="text-muted-foreground mb-6">We can engineer a similar aesthetic tailored to your specific architectural requirements.</p>
              <Link href={`/quote?reference=${project.id}`} className="block">
                <div className="flex items-center justify-center w-full bg-primary hover:bg-primary/90 text-primary-foreground rounded-none h-12 uppercase tracking-widest text-xs font-bold">
                  Start a Quote
                </div>
              </Link>
            </div>
          </div>

          {/* Content Column */}
          <div className="lg:col-span-2 space-y-16">
            {project.challenge && (
              <div className="prose prose-invert max-w-none">
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight mb-6 flex items-center gap-3">
                  <Hammer className="w-8 h-8 text-primary" /> The Challenge
                </h2>
                <p className="text-lg leading-relaxed text-muted-foreground">{project.challenge}</p>
              </div>
            )}

            {/* Gallery Before/After if available */}
            {(project.beforeImages?.length || (project.afterImages && project.afterImages.length > 1)) && (
              <div>
                <h2 className="text-3xl font-display font-bold uppercase tracking-tight mb-8">Process & Details</h2>
                <div className="grid grid-cols-2 gap-4">
                  {project.beforeImages?.map((img, i) => (
                    <div key={`before-${i}`} className="aspect-square bg-card border border-border relative">
                      <div className="absolute top-4 left-4 bg-black/80 px-3 py-1 text-xs font-bold uppercase tracking-widest z-10 text-white border border-white/20">Before</div>
                      <img src={img} alt="Before" className="w-full h-full object-cover opacity-60" />
                    </div>
                  ))}
                  {project.afterImages?.slice(1).map((img, i) => (
                    <div key={`after-${i}`} className="aspect-square bg-card border border-border">
                      <img src={img} alt="Detail" className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

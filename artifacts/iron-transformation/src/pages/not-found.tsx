import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background border-t border-border relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[30vw] font-display font-bold text-muted-foreground/5 pointer-events-none select-none">
        404
      </div>
      
      <div className="text-center relative z-10 p-6">
        <div className="w-16 h-1 bg-primary mx-auto mb-8"></div>
        <h1 className="text-5xl md:text-7xl font-display font-bold text-foreground mb-6 uppercase tracking-tighter">
          Dead End
        </h1>
        <p className="text-xl text-muted-foreground max-w-md mx-auto mb-10 font-light">
          The architectural piece you are looking for has not been fabricated or does not exist.
        </p>
        <Link href="/" className="inline-flex">
          <div className="flex items-center justify-center bg-primary hover:bg-primary/90 text-primary-foreground h-12 px-8 rounded-none uppercase tracking-widest font-bold gap-2">
            <ArrowLeft className="w-4 h-4" /> Return to Studio
          </div>
        </Link>
      </div>
    </div>
  );
}

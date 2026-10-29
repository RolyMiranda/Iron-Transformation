import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { ArrowRight, ChevronDown, CircleHelp, Phone } from "lucide-react";

export function Horizontal() {
  return (
    <main className="relative h-screen min-h-[620px] w-full overflow-hidden bg-background text-foreground">
      <img
        src="/__mockup/images/showroom-entry.webp"
        alt="Iron Transformation showroom"
        className="absolute inset-0 h-full w-full object-contain"
      />
      <div className="absolute inset-0 bg-foreground/10" aria-hidden="true" />
      <div className="absolute bottom-48 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-background/90 px-5 py-3 text-sm font-semibold shadow-xl backdrop-blur-md md:flex">
        <span>Railings</span><span className="text-muted-foreground">·</span><span>Doors</span><span className="bg-primary/10 px-3 py-1 text-primary">Gates</span><span>Lighting</span>
      </div>
      <section className="absolute inset-x-3 bottom-3 mx-auto grid max-h-[min(45dvh,22rem)] w-full max-w-[96rem] gap-3 overflow-y-auto rounded-xl border-2 border-border bg-background/78 p-3 shadow-2xl backdrop-blur-md sm:inset-x-4 sm:p-4 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start">
        <header className="flex min-w-0 items-center justify-between gap-3 lg:block lg:border-r lg:border-border lg:pr-4">
          <div>
            <h1 className="text-lg font-bold sm:text-xl">Request a quote</h1>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">Interested in stairs · 0 designs</p>
            <p className="mt-1 hidden text-sm font-semibold lg:block">+1 813 797 2316</p>
            <Button type="button" size="icon" variant="outline" className="mt-2 hidden h-11 w-11 lg:inline-flex" aria-label="Showroom help"><CircleHelp aria-hidden="true" /></Button>
          </div>
          <Button type="button" variant="outline" className="min-h-12 gap-2 md:hidden"><Phone aria-hidden="true" />Call</Button>
        </header>
        <form className="grid min-w-0 gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(7rem,0.52fr)_auto_auto] lg:items-end">
          <label className="text-sm font-semibold">Name *
            <Input className="mt-1 h-12 bg-background text-base" />
          </label>
          <label className="text-sm font-semibold">Phone *
            <Input className="mt-1 h-12 bg-background text-base" />
          </label>
          <label className="text-sm font-semibold">ZIP code *
            <Input className="mt-1 h-12 bg-background text-base" />
          </label>
          <Button type="button" variant="outline" className="min-h-12 gap-2 px-4 text-base"><Phone aria-hidden="true" />Call</Button>
          <Button type="submit" className="min-h-12 gap-2 px-4 text-base font-bold">Request quote <ArrowRight aria-hidden="true" /></Button>
          <Button type="button" variant="link" className="min-h-11 justify-start px-1 md:col-span-2 lg:col-span-5">More details / email (optional) <ChevronDown aria-hidden="true" /></Button>
        </form>
      </section>
    </main>
  );
}

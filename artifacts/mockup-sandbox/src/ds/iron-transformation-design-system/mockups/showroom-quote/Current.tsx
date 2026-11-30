import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { CircleHelp, Minus, Plus } from "lucide-react";

export function Current() {
  return (
    <main className="relative h-screen min-h-[620px] w-full overflow-hidden bg-background text-foreground">
      <img
        src="/__mockup/images/showroom-entry.webp"
        alt="Iron Transformation showroom"
        className="absolute inset-0 h-full w-full object-contain"
      />
      <div className="absolute inset-0 bg-foreground/10" aria-hidden="true" />
      <section className="absolute bottom-4 right-4 w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-xl border-2 border-border bg-background/90 shadow-2xl backdrop-blur-xl">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-background/95 px-3 py-3">
          <div>
            <h1 className="text-base font-bold">Request a quote</h1>
            <p className="mt-1 text-sm text-muted-foreground">Interested in stairs · 0 designs</p>
          </div>
          <Button type="button" size="icon" variant="outline" className="h-11 w-11" aria-label="Showroom help">
            <CircleHelp aria-hidden="true" />
          </Button>
        </header>
        <form className="grid grid-cols-2 gap-2 p-3">
          <label className="text-sm font-semibold">Name *
            <Input className="mt-1 h-11 bg-background" />
          </label>
          <label className="text-sm font-semibold">Phone *
            <Input className="mt-1 h-11 bg-background" />
          </label>
          <label className="text-sm font-semibold">ZIP *
            <Input className="mt-1 h-11 bg-background" />
          </label>
          <Button type="button" size="icon" variant="outline" className="mt-5 h-11 w-11" aria-label="Collapse quote form"><Minus aria-hidden="true" /></Button>
          <Button type="button" variant="link" className="col-span-2 min-h-11 justify-start px-1">Photo or details (optional) <Plus aria-hidden="true" /></Button>
          <Button type="submit" className="col-span-2 min-h-11">Get a quote</Button>
        </form>
      </section>
    </main>
  );
}

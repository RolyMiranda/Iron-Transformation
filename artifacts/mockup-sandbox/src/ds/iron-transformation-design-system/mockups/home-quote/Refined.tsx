import { useState } from "react";
import { ArrowRight, Check, DoorOpen, Fence, Phone, Mail } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";

const projects = [
  { id: "Gate", label: "Gate", Icon: Fence },
  { id: "Railing", label: "Railing", Icon: Fence },
  { id: "Iron Door", label: "Iron door", Icon: DoorOpen },
];

export function RefinedHomeQuote() {
  const [project, setProject] = useState("Gate");
  const [contact, setContact] = useState("call");

  return (
    <main className="min-h-screen bg-background p-5 sm:p-8">
      <Card className="mx-auto w-full max-w-[700px]">
        <CardHeader className="border-b border-border px-6 py-5 sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Free estimate</p>
          <CardTitle className="mt-1 font-serif text-3xl font-normal tracking-tight text-foreground">
            Tell us about your project
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 py-6 sm:px-8 sm:py-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2">
              <Label htmlFor="quote-name">Full name *</Label>
              <Input id="quote-name" autoComplete="name" />
            </label>
            <label className="grid gap-2">
              <Label htmlFor="quote-phone">Phone number *</Label>
              <Input id="quote-phone" type="tel" autoComplete="tel" />
            </label>
            <label className="grid gap-2">
              <Label htmlFor="quote-city">City *</Label>
              <Input id="quote-city" autoComplete="address-level2" />
            </label>
            <fieldset className="grid gap-2 sm:col-span-2">
              <legend className="text-sm font-medium text-foreground">Project type *</legend>
              <div className="grid grid-cols-3 gap-2">
                {projects.map(({ id, label, Icon }) => {
                  const selected = project === id;
                  return (
                    <Button
                      key={id}
                      type="button"
                      variant={selected ? "secondary" : "outline"}
                      aria-pressed={selected}
                      onClick={() => setProject(id)}
                      className="flex h-auto min-h-[72px] w-full flex-col gap-1.5 px-2 py-3 text-xs"
                    >
                      <span className="flex w-full items-center justify-between">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                      <span className="w-full text-left">{label}</span>
                    </Button>
                  );
                })}
              </div>
            </fieldset>
          </div>
          <div className="mt-6 grid gap-2 border-t border-border pt-5">
            <span className="text-sm font-medium text-foreground">How should we contact you?</span>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={contact === "call" ? "secondary" : "outline"} onClick={() => setContact("call")} className="w-full justify-start">
                <Phone className="h-4 w-4" aria-hidden="true" /> Call
              </Button>
              <Button type="button" variant={contact === "email" ? "secondary" : "outline"} onClick={() => setContact("email")} className="w-full justify-start">
                <Mail className="h-4 w-4" aria-hidden="true" /> Email
              </Button>
            </div>
            {contact === "email" && (
              <label className="mt-3 grid gap-2">
                <Label htmlFor="quote-email">Email *</Label>
                <Input id="quote-email" type="email" autoComplete="email" />
              </label>
            )}
          </div>
          <Button type="button" size="lg" className="mt-6 w-full justify-between">
            Get my free estimate <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

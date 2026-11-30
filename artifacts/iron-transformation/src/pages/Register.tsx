import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";
const logoPath = "/logo.png";

export default function Register() {
  useSEO({ title: "Create Account", noindex: true });
  const [, setLocation] = useLocation();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords don't match.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 900));
    setLoading(false);
    setLocation("/account");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 py-20">
      <div className="w-full max-w-md">
        <div className="text-center mb-12">
          <img src={logoPath} alt="Iron Transformation logo" width={1913} height={896} decoding="async" className="h-16 w-auto object-contain mx-auto mb-8 opacity-90" />
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight mb-3">Create Account</h1>
          <p className="text-muted-foreground">Track your projects and orders in one place.</p>
        </div>

        <div className="bg-card border border-border p-8 md:p-10">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Full Name *</label>
              <Input required value={form.name} onChange={e => update("name", e.target.value)}
                className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base" />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Email Address *</label>
              <Input type="email" required value={form.email} onChange={e => update("email", e.target.value)}
                className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
                placeholder="your@email.com" />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Phone Number</label>
              <Input type="tel" value={form.phone} onChange={e => update("phone", e.target.value)}
                className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
                placeholder="(813) 000-0000" />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Password *</label>
              <div className="relative">
                <Input type={showPw ? "text" : "password"} required value={form.password}
                  onChange={e => update("password", e.target.value)}
                  className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base pr-12"
                  placeholder="Min. 8 characters" />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Confirm Password *</label>
              <Input type="password" required value={form.confirm} onChange={e => update("confirm", e.target.value)}
                className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base" />
            </div>

            {error && (
              <div className="border border-destructive/50 bg-destructive/10 text-destructive text-sm px-4 py-3">{error}</div>
            )}

            <Button type="submit" disabled={loading}
              className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest font-bold text-sm mt-2">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <span className="flex items-center gap-2">Create Account <ArrowRight className="w-4 h-4" /></span>
              )}
            </Button>
          </form>

          <div className="mt-8 pt-8 border-t border-border text-center">
            <p className="text-muted-foreground text-sm">
              Already have an account?{" "}
              <Link href="/login" className="text-primary hover:underline font-bold uppercase tracking-widest text-xs">Sign In</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6 uppercase tracking-widest">
          <Link href="/" className="hover:text-primary transition-colors">← Return to Studio</Link>
        </p>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";
const logoPath = "/logo.png";

export default function Login() {
  useSEO({ title: "Sign In", noindex: true });
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    // Simulate auth — replace with real endpoint when auth is implemented
    await new Promise(r => setTimeout(r, 800));
    setLoading(false);
    if (email && password) {
      setLocation("/account");
    } else {
      setError("Please enter your email and password.");
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 py-20">
      <div className="w-full max-w-md">
        <div className="text-center mb-12">
          <img src={logoPath} alt="Iron Transformation logo" width={1913} height={896} decoding="async" className="h-16 w-auto object-contain mx-auto mb-8 opacity-90" />
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight mb-3">Sign In</h1>
          <p className="text-muted-foreground">Access your projects and order history.</p>
        </div>

        <div className="bg-card border border-border p-8 md:p-10">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Email Address</label>
              <Input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base"
                placeholder="your@email.com"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs uppercase tracking-widest font-bold text-muted-foreground">Password</label>
                <button type="button" className="text-xs text-primary hover:underline uppercase tracking-widest">
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="h-14 bg-background border-border rounded-none focus-visible:ring-primary text-base pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="border border-destructive/50 bg-destructive/10 text-destructive text-sm px-4 py-3">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-14 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground uppercase tracking-widest font-bold text-sm"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <span className="flex items-center gap-2">Sign In <ArrowRight className="w-4 h-4" /></span>
              )}
            </Button>
          </form>

          <div className="mt-8 pt-8 border-t border-border text-center">
            <p className="text-muted-foreground text-sm">
              Don't have an account?{" "}
              <Link href="/register" className="text-primary hover:underline font-bold uppercase tracking-widest text-xs">
                Create Account
              </Link>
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

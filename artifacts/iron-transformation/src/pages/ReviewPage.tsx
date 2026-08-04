import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Star, ArrowRight, Loader2, CheckCircle2 } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function ReviewPage() {
  const { token } = useParams<{ token: string }>();
  useSEO({ title: "Customer Review", noindex: true, seoSlug: "review/:token" });
  const [, setLocation] = useLocation();
  const [request, setRequest] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!token) return;
    Promise.all([
      fetch(`${BASE}/api/review-requests/token/${token}`).then(r => r.ok ? r.json() : Promise.reject()),
      fetch(`${BASE}/api/review-settings`).then(r => r.ok ? r.json() : null),
    ])
      .then(([req, sett]) => {
        setRequest(req);
        setSettings(sett);
        // Track link open
        fetch(`${BASE}/api/review-requests/token/${token}/open`, { method: "POST" }).catch(() => {});
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="min-h-screen bg-background pt-32 pb-20 flex items-center justify-center">
        <div className="text-center max-w-md px-6">
          <p className="text-xl text-muted-foreground">Link not found or expired.</p>
          <button onClick={() => setLocation("/")} className="mt-8 bg-primary text-primary-foreground px-8 py-3 uppercase tracking-widest text-xs font-bold">
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const projectType = request.projectType ?? "Default";
  const phrases: string[] = (settings?.guidePhrases ?? {})[projectType]
    ?? (settings?.guidePhrases ?? {})["Default"]
    ?? [
      "The quality of the work exceeded our expectations.",
      "Professional team, on-time delivery, beautiful result.",
      "Highly recommend Iron Transformation to anyone in Florida.",
    ];

  const googleReviewUrl = settings?.googleReviewUrl
    ? settings.googleReviewUrl
    : `https://www.google.com/search?q=Iron+Transformation+Tampa+Bay`;

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || rating < 1 || !reviewText.trim()) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch(`${BASE}/api/review-requests/token/${token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, reviewText: reviewText.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Unable to submit review");
      setRequest(payload);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="h-16 border-b border-border flex items-center px-8">
        <img src="/logo.png" alt="Iron Transformation" className="h-8 w-auto object-contain" />
      </div>

      <div className="max-w-2xl mx-auto px-6 pt-16 pb-24">
        {/* Greeting */}
        <div className="mb-10">
          <div className="text-xs uppercase tracking-widest font-bold text-primary mb-3">Thank you, {request.customerName.split(" ")[0]}</div>
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight leading-tight mb-4">
            Your project<br />is complete.
          </h1>
          <p className="text-muted-foreground">
            We'd love to hear about your experience. Your review helps other homeowners in Florida discover our work.
          </p>
        </div>

        {/* Project photo (if available + consent given) */}
        {request.projectPhotoUrl && request.photoConsent && (
          <div className="mb-10 border border-border overflow-hidden">
            <img
              src={request.projectPhotoUrl}
              alt="Your completed project"
              className="w-full aspect-video object-cover"
            />
            <div className="px-4 py-2 bg-card text-xs text-muted-foreground border-t border-border">
              Your completed {request.projectType ?? "project"} — built by Iron Transformation
            </div>
          </div>
        )}

        {/* Guide phrases */}
        <div className="bg-card border border-border p-6 mb-8">
          <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-4">
            What others have said — use these as inspiration, not a script
          </div>
          <ul className="space-y-3">
            {phrases.slice(0, 3).map((phrase, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-foreground">
                <Star className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />
                <span className="italic text-muted-foreground">"{phrase}"</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground/60 mt-5">
            Write your review in your own words — Google's guidelines prohibit copying pre-written text.
          </p>
        </div>

        {!submitted && request.status !== "submitted" ? (
          <form onSubmit={submitReview} className="bg-card border border-border p-6 space-y-6">
            <div>
              <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-3">
                Share your experience
              </div>
              <div className="flex gap-2" aria-label="Choose a rating">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} star${value === 1 ? "" : "s"}`}
                    onClick={() => setRating(value)}
                    className={`p-1 transition-colors ${value <= rating ? "text-yellow-500" : "text-muted-foreground/30 hover:text-yellow-500"}`}
                  >
                    <Star className="w-7 h-7 fill-current" />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={reviewText}
              onChange={(event) => setReviewText(event.target.value)}
              required
              rows={5}
              placeholder="Tell us about your experience in your own words…"
              className="w-full bg-background border border-border p-4 text-sm outline-none focus:border-primary resize-y"
            />
            {submitError && <p className="text-sm text-destructive">{submitError}</p>}
            <button
              type="submit"
              disabled={submitting || rating < 1 || !reviewText.trim()}
              className="w-full flex items-center justify-center gap-3 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground h-14 uppercase tracking-widest font-bold text-sm transition-colors"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              Submit Feedback
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="bg-primary/10 border border-primary/30 p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <div className="font-bold uppercase tracking-widest text-xs text-primary">Thank you for your feedback</div>
                <p className="text-sm text-muted-foreground mt-1">Your feedback was recorded. If you are willing, please share it publicly on Google too.</p>
              </div>
            </div>
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-3 bg-primary hover:bg-primary/90 text-primary-foreground h-16 uppercase tracking-widest font-bold text-sm transition-colors"
            >
              <Star className="w-5 h-5" />
              Leave a Review on Google
              <ArrowRight className="w-4 h-4" />
            </a>
            <p className="text-[11px] text-center text-muted-foreground">
              Opens Google Maps — sign in with your Google account to post.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

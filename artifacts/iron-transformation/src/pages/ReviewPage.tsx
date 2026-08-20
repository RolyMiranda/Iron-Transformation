import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Star, ArrowRight, Loader2, CheckCircle2, ExternalLink, MessageSquare } from "lucide-react";
import { useSEO } from "@/hooks/useSEO";
import { LocalCaptcha } from "@/components/LocalCaptcha";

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
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaVisible, setCaptchaVisible] = useState(false);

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
  const googleReviewUrl = typeof settings?.googleReviewUrl === "string"
    ? settings.googleReviewUrl.trim()
    : "";

  const isShopOrder = request.orderType === "shop";
  const neutralQuestions = isShopOrder
    ? [
        "What did you purchase?",
        "How was the ordering and delivery experience?",
        "How are you using the product?",
      ]
    : [
        "What did we build or install for you?",
        "How was the communication and installation experience?",
        "What would you like another homeowner to know?",
      ];

  const trackClick = (path: string) => {
    const url = `${window.location.origin}${BASE}/api/review-requests/token/${token}/${path}`;
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([], { type: "application/json" }));
      return;
    }
    fetch(url, { method: "POST", keepalive: true }).catch(() => {});
  };

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || rating < 1 || !reviewText.trim()) return;
    if (!captchaVisible) {
      setCaptchaVisible(true);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch(`${BASE}/api/review-requests/token/${token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
         body: JSON.stringify({ rating, reviewText: reviewText.trim(), captchaToken, captchaAnswer }),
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
        <img src="/logo.png" alt="Iron Transformation logo" width={1913} height={896} decoding="async" className="h-8 w-auto object-contain" />
      </div>

      <div className="max-w-2xl mx-auto px-6 pt-16 pb-24">
        {/* Greeting */}
        <div className="mb-10">
          <div className="text-xs uppercase tracking-widest font-bold text-primary mb-3">Thank you, {request.customerName.split(" ")[0]}</div>
          <h1 className="text-4xl font-display font-bold uppercase tracking-tight leading-tight mb-4">
            Your project<br />is complete.
          </h1>
          <p className="text-muted-foreground">
            We’d appreciate your honest experience. Choose Google first, or leave private feedback below if that is more comfortable.
          </p>
        </div>

        {/* Project photo (if available + consent given) */}
        {request.projectPhotoUrl && request.photoConsent && (
          <div className="mb-10 border border-border overflow-hidden">
            <img
              src={request.projectPhotoUrl}
              alt="Your completed project"
              width={1200}
              height={675}
              loading="lazy"
              decoding="async"
              className="w-full aspect-video object-cover"
            />
            <div className="px-4 py-2 bg-card text-xs text-muted-foreground border-t border-border">
              Your completed {request.projectType ?? "project"} — built by Iron Transformation
            </div>
          </div>
        )}

        {/* Google first: never require an internal review before showing it. */}
        <div className="bg-card border border-primary/40 p-6 mb-6">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-10 h-10 bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest font-bold text-primary mb-1">Public review</div>
              <h2 className="text-xl font-display font-bold uppercase tracking-tight">Share your experience on Google</h2>
              <p className="text-sm text-muted-foreground mt-2">All honest feedback is welcome. Google will open in a new tab.</p>
            </div>
          </div>
          {googleReviewUrl ? (
            <>
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick("google-click")}
                className="w-full flex items-center justify-center gap-3 bg-primary hover:bg-primary/90 text-primary-foreground h-14 uppercase tracking-widest font-bold text-sm transition-colors"
              >
                Leave a Google review
                <ExternalLink className="w-4 h-4" />
              </a>
              <p className="text-[11px] text-center text-muted-foreground mt-3">
                You can close this page after posting. No rating or wording is required.
              </p>
            </>
          ) : (
            <div className="border border-yellow-500/30 bg-yellow-500/5 p-4 text-sm text-muted-foreground">
              The direct Google review link is not configured yet. You can still leave private feedback below.
            </div>
          )}
        </div>

        {!submitted && request.status !== "submitted" ? (
          <details className="bg-card border border-border group">
            <summary
              onClick={() => trackClick("site-review-click")}
              className="list-none cursor-pointer p-6 flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5 text-muted-foreground" />
                <span>
                  <span className="block text-xs uppercase tracking-widest font-bold">Private feedback</span>
                  <span className="block text-sm text-muted-foreground mt-1">Prefer to share feedback with our team?</span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-muted-foreground transition-transform group-open:rotate-90" />
            </summary>
            <form onSubmit={submitReview} className="px-6 pb-6 pt-1 space-y-6 border-t border-border">
              <div className="pt-5">
                <div className="text-xs uppercase tracking-widest font-bold text-muted-foreground mb-3">
                  Optional private rating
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
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Answer any questions that feel useful. Please use your own words.</p>
                {neutralQuestions.map((question) => (
                  <p key={question} className="text-sm text-muted-foreground">• {question}</p>
                ))}
              </div>
              <textarea
                value={reviewText}
                onChange={(event) => setReviewText(event.target.value)}
                required
                rows={5}
                placeholder="Share anything you would like our team to know…"
                className="w-full bg-background border border-border p-4 text-sm outline-none focus:border-primary resize-y"
              />
            {captchaVisible ? <LocalCaptcha onChange={({ token, answer }) => { setCaptchaToken(token); setCaptchaAnswer(answer); }} label="Security check" /> : null}
              {submitError && <p className="text-sm text-destructive">{submitError}</p>}
              <button
                type="submit"
                disabled={submitting || rating < 1 || !reviewText.trim()}
                className="w-full flex items-center justify-center gap-3 border border-primary text-primary hover:bg-primary/10 disabled:opacity-50 disabled:cursor-not-allowed h-14 uppercase tracking-widest font-bold text-sm transition-colors"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                Send private feedback
              </button>
            </form>
          </details>
        ) : (
          <div className="bg-primary/10 border border-primary/30 p-5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-widest text-xs text-primary">Thank you for your feedback</div>
              <p className="text-sm text-muted-foreground mt-1">Your private feedback was recorded. You can still use the Google button above if you would like to share publicly.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export function LocalCaptcha({
  onChange,
  label = "Security check",
}: {
  onChange: (value: { token: string; answer: string }) => void;
  label?: string;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadChallenge = () => {
    setLoading(true);
    setError(false);
    setAnswer("");
    onChange({ token: "", answer: "" });
    fetch(`${BASE}/api/captcha/challenge`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Captcha unavailable");
        return response.json() as Promise<{ token: string; question: string }>;
      })
      .then((challenge) => {
        setQuestion(challenge.question);
        onChange({ token: challenge.token, answer: "" });
      })
      .catch(() => {
        setQuestion("");
        setError(true);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadChallenge();
  }, []);

  return (
    <div className="rounded border border-border bg-card/60 p-3">
      <div className="flex items-center justify-between gap-3">
        <label className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
          <span className="mt-1 block text-sm normal-case tracking-normal text-foreground">
            {loading ? "…" : error ? "Unavailable" : question}
          </span>
        </label>
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          value={answer}
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, "").slice(0, 2);
            setAnswer(next);
            const token = (event.currentTarget.form?.querySelector("input[data-captcha-token]") as HTMLInputElement | null)?.value || "";
            onChange({ token, answer: next });
          }}
          aria-label={label}
          placeholder="?"
          disabled={loading || error}
          className="h-10 w-16 border border-border bg-background px-2 text-center text-sm text-foreground outline-none focus:border-primary"
        />
      </div>
      {error && (
        <button type="button" onClick={loadChallenge} className="mt-2 text-[10px] font-semibold text-primary underline">
          Try again
        </button>
      )}
      <input data-captcha-token type="hidden" value="" readOnly aria-hidden="true" />
    </div>
  );
}
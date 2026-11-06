import { useEffect } from "react";
import { faqStructuredData, type AnswerEntry } from "@/seo/answerContent";

/** Replace the initial FAQ with the actual rendered copy, including admin edits. */
export function useFaqSchema(entries: readonly AnswerEntry[], language: string, path: string) {
  const serialized = JSON.stringify(entries);
  useEffect(() => {
    let script = document.querySelector<HTMLScriptElement>('script[data-seo-faq-schema="true"]');
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.dataset.seoFaqSchema = "true";
      document.head.appendChild(script);
    }
    // Use the public canonical rather than a stale tag from the previous SPA route
    // or the development preview's hostname.
    if (entries.length) {
      script.textContent = JSON.stringify(faqStructuredData(JSON.parse(serialized), `https://irontransformation.com${path}`, language))
        .replace(/</g, "\\u003c");
    } else {
      script.remove();
    }
    return () => { script.remove(); };
  }, [serialized, language, path]);
}

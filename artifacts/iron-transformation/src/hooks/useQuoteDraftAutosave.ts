import { useEffect, useRef, useState } from "react";
import { acknowledgeContactDraft, activeDraftFlows, stageContactDraft } from "@/lib/quoteDraftOutbox";
import { leadContactKey } from "@/lib/leadContact";

type DraftPayload = {
  flowId: string;
  projectId: string;
  contextId: string;
  step: number;
  formData: Record<string, string | boolean>;
  uploadedPhotos: { name: string; url: string }[];
};

// Serialize writes so a slower, older response cannot erase newly entered contact.
// Flush on blur/navigation as well as the debounce: mobile visitors often leave
// immediately after entering a number.
export function useQuoteDraftAutosave(payload: DraftPayload, enabled: boolean) {
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedContactKey, setSavedContactKey] = useState("");
  const latest = useRef("");
  const saved = useRef("");
  const inFlight = useRef(false);
  const completed = useRef(false);
  const mounted = useRef(true);
  const url = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/quotes/drafts`;
  latest.current = enabled ? JSON.stringify(payload) : "";
  const updateStatus = (value: typeof status) => { if (mounted.current) setStatus(value); };

  async function flush() {
    const body = latest.current;
    if (completed.current || !body || body === saved.current || inFlight.current) return;
    inFlight.current = true;
    updateStatus("saving");
    let ok = false;
    try {
      const response = await fetch(url, {
        method: "POST", credentials: "include", keepalive: true,
        headers: { "Content-Type": "application/json" }, body,
      });
      if (!response.ok) throw new Error("Draft save failed");
      const result = await response.json();
      if (result.saved !== true) throw new Error("Draft was not persisted");
      saved.current = body;
      if (mounted.current) setSavedContactKey(leadContactKey(JSON.parse(body).formData));
      acknowledgeContactDraft(payload.flowId, body);
      ok = true;
      updateStatus("saved");
    } catch {
      updateStatus("error");
    } finally {
      inFlight.current = false;
      if (!mounted.current) activeDraftFlows.delete(payload.flowId);
      if (completed.current) {
        void fetch(`${url}/${encodeURIComponent(payload.flowId)}`, {
          method: "DELETE", credentials: "include", keepalive: true,
        }).catch(() => undefined);
      } else if (ok && latest.current !== body) {
        void flush();
      }
    }
  }

  useEffect(() => {
    if (latest.current && !completed.current) stageContactDraft(payload.flowId, latest.current);
    const timer = window.setTimeout(() => void flush(), 350);
    return () => window.clearTimeout(timer);
  }, [enabled, JSON.stringify(payload)]);

  useEffect(() => {
    mounted.current = true;
    activeDraftFlows.add(payload.flowId);
    const save = () => void flush();
    const saveOnExit = () => {
      const body = latest.current;
      // Beacon is queued by the browser independently of the page lifetime.
      // Do not send concurrently with an older write: its completion will flush
      // the newer payload through the serialized keepalive path.
      if (!completed.current && !inFlight.current && body && body !== saved.current
        && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return;
      save();
    };
    const hidden = () => { if (document.visibilityState === "hidden") saveOnExit(); };
    const interval = window.setInterval(save, 15_000);
    document.addEventListener("focusout", save);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", saveOnExit);
    window.addEventListener("online", save);
    return () => {
      saveOnExit();
      mounted.current = false;
      if (!inFlight.current) activeDraftFlows.delete(payload.flowId);
      window.clearInterval(interval);
      document.removeEventListener("focusout", save);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", saveOnExit);
      window.removeEventListener("online", save);
    };
  }, []);

  function complete() {
    completed.current = true;
    acknowledgeContactDraft(payload.flowId);
    latest.current = "";
    void fetch(`${url}/${encodeURIComponent(payload.flowId)}`, {
      method: "DELETE", credentials: "include", keepalive: true,
    }).catch(() => undefined);
  }

  const currentContactKey = leadContactKey(payload.formData);
  return { status, retry: flush, complete, contactSaved: Boolean(enabled && currentContactKey && currentContactKey === savedContactKey) };
}

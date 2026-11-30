import { useEffect, useRef, useState } from "react";
import { toast } from "@workspace/iron-transformation-design-system/hooks/use-toast";
import { ToastAction } from "@workspace/iron-transformation-design-system/components/ui/toast";

/** Visible time for success toasts that offer Deshacer. */
export const UNDO_WINDOW_MS = 5_000;

export function errorMessage(error: unknown, fallback = "No se pudo guardar.") {
  if (error instanceof Error && error.message) {
    // customFetch prefixes messages with "HTTP 400 Bad Request: ..."; keep the readable part.
    return error.message.replace(/^HTTP \d+[^:]*:\s*/, "") || fallback;
  }
  return fallback;
}

/** Move a stale legacy quote editor to the canonical ten-stage workflow. */
export function redirectToQuoteWorkflowOnConflict(error: unknown, quoteId: number) {
  if (!errorMessage(error, "").includes("El avance de esta cotización se registra en el flujo de diez pasos.")) {
    return false;
  }
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
  window.location.assign(`${base}/admin/quotes?quoteId=${encodeURIComponent(quoteId)}`);
  return true;
}

export function isSessionExpired(error: unknown) {
  const status = (error as { status?: unknown } | null)?.status;
  return status === 401;
}

/** Success toast. When `onUndo` is provided the change is reversible for 5 seconds. */
export function notifySaved(title: string, onUndo?: () => void) {
  toast({
    className: "ops-toast",
    title,
    duration: UNDO_WINDOW_MS,
    action: onUndo ? (
      <ToastAction altText="Deshacer" onClick={onUndo} data-testid="button-toast-undo">Deshacer</ToastAction>
    ) : undefined,
  });
}

/** Failure toast with a Reintentar action. The caller has already rolled back the UI. */
export function notifyFailed(error: unknown, onRetry?: () => void) {
  if (isSessionExpired(error)) {
    redirectToLogin();
    return;
  }
  toast({
    className: "ops-toast",
    variant: "destructive",
    title: "No se pudo guardar",
    description: errorMessage(error, "Revisa la conexión e inténtalo otra vez."),
    duration: UNDO_WINDOW_MS,
    action: onRetry ? (
      <ToastAction altText="Reintentar" onClick={onRetry} data-testid="button-toast-retry">Reintentar</ToastAction>
    ) : undefined,
  });
}

/**
 * Sends the user to the admin login and back to the exact screen (including an
 * open drawer). Forms keep their values in sessionStorage drafts beforehand.
 */
export function redirectToLogin() {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
  const current = `${window.location.pathname.slice(base.length) || "/admin"}${window.location.search}`;
  window.location.assign(`${base}/admin/login?returnTo=${encodeURIComponent(current)}`);
}

/* ── Session-safe drafts (no secrets: only the visible form fields) ───────── */

const DRAFT_PREFIX = "iron-admin-draft:";

export function readDraft<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(DRAFT_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage may be full or disabled; the form still works without a draft.
  }
}

export function clearDraft(key: string) {
  try {
    window.sessionStorage.removeItem(DRAFT_PREFIX + key);
  } catch {
    // ignore
  }
}

/** Persist form values while `active` so an expired session never loses typed text. */
export function useDraftPersistence(key: string, value: unknown, active: boolean) {
  const serialized = JSON.stringify(value);
  useEffect(() => {
    if (!active) return;
    writeDraft(key, JSON.parse(serialized));
  }, [active, key, serialized]);
}

/** True only after `loading` has lasted longer than `delay` ms (avoids skeleton flashes). */
export function useDelayedFlag(loading: boolean, delay = 300) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => setShow(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay, loading]);
  return show;
}

/** Returns keys that appeared after the first successful load (for the 1.5 s highlight). */
export function useFreshKeys(keys: string[] | undefined) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const signature = keys?.join("|") ?? "";
  useEffect(() => {
    if (!keys) return;
    if (seen.current === null) {
      seen.current = new Set(keys);
      return;
    }
    const added = keys.filter((key) => !seen.current?.has(key));
    for (const key of keys) seen.current.add(key);
    if (!added.length) return;
    setFresh(new Set(added));
    const timer = window.setTimeout(() => setFresh(new Set()), 1_500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return fresh;
}

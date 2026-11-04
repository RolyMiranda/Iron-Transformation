const KEY = "iron-transformation.pending-contact-drafts";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
type Pending = { body: string; savedAt: number };
export const activeDraftFlows = new Set<string>();
let replaying = false;

function read(): Record<string, Pending> {
  try {
    const entries = JSON.parse(localStorage.getItem(KEY) || "{}");
    const pending = Object.fromEntries(Object.entries(entries).filter(([, entry]) => {
      const item = entry as Pending;
      return typeof item?.body === "string" && Number.isFinite(item.savedAt) && Date.now() - item.savedAt < MAX_AGE;
    })) as Record<string, Pending>;
    if (Object.keys(pending).length !== Object.keys(entries).length) write(pending);
    return pending;
  } catch { return {}; }
}

function write(entries: Record<string, Pending>) {
  try {
    if (Object.keys(entries).length) localStorage.setItem(KEY, JSON.stringify(entries));
    else localStorage.removeItem(KEY);
  } catch { /* Live server saving still works if browser storage is unavailable. */ }
}

export function stageContactDraft(flowId: string, body: string) {
  const { formData } = JSON.parse(body);
  if (!String(formData.customerPhone || "").trim() && !String(formData.customerEmail || "").trim()) {
    acknowledgeContactDraft(flowId);
    return;
  }
  const entries = read();
  entries[flowId] = { body, savedAt: Date.now() };
  write(entries);
}

export function acknowledgeContactDraft(flowId: string, body?: string) {
  const entries = read();
  if (body && entries[flowId]?.body !== body) return;
  delete entries[flowId];
  write(entries);
}

// Replay only inactive forms. An active form owns serialization of its writes.
export async function replayContactDrafts(url = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/api/quotes/drafts`) {
  if (replaying || !navigator.onLine) return;
  replaying = true;
  try {
    for (const [flowId, entry] of Object.entries(read())) {
      if (activeDraftFlows.has(flowId)) continue;
      activeDraftFlows.add(flowId);
      try {
        const response = await fetch(url, {
          method: "POST", credentials: "include", keepalive: true,
          headers: { "Content-Type": "application/json" }, body: entry.body,
        });
        if (response.ok) acknowledgeContactDraft(flowId, entry.body);
        else if (response.status === 400) acknowledgeContactDraft(flowId, entry.body);
        else break; // Respect rate limits and server outages.
      } catch { break; }
      finally { activeDraftFlows.delete(flowId); }
    }
  } finally { replaying = false; }
}

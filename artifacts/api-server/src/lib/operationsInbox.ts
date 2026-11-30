export type InboxKind = "quote" | "call" | "appointment";
export type InboxRecord = {
  key: string;
  kind: InboxKind;
  entityId: number;
  quoteId: number | null;
  customerName: string;
  phone: string | null;
  email: string | null;
  title: string;
  summary: string;
  source: string;
  status: string;
  date: string;
  dueAt: string | null;
  updatedAt: string;
};
export type InboxAction = {
  action: "done" | "snooze" | "reopen";
  snoozedUntil?: string;
  recordedAt: string;
  sourceVersion: string;
};

export function normalizedPhone(value: string | null | undefined) {
  const digits = (value ?? "").replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits.length >= 7 ? digits : "";
}

export function normalizedEmail(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

export function operationsSource(value: string | null | undefined, status?: string) {
  if (/vapi|phone|call/i.test(value ?? "")) return "Llamada · Mía";
  if (/chat|laura|mia/i.test(value ?? "") || status === "chat-lead") return "Chat · Mía";
  if (/admin|manual/i.test(value ?? "")) return "Administración";
  if (/ads|google/i.test(value ?? "")) return "Google Ads";
  return "Formulario web";
}

/** Display grouping only: source records are never merged or deleted. */
export function buildOperationsInbox(records: InboxRecord[], actions: Record<string, InboxAction>, now = Date.now()) {
  const parent = records.map((_, index) => index);
  const find = (index: number): number => parent[index] === index ? index : (parent[index] = find(parent[index]));
  const seen = new Map<string, number>();
  records.forEach((record, index) => {
    const identities = [
      record.quoteId !== null ? `quote:${record.quoteId}` : "",
      normalizedPhone(record.phone) ? `phone:${normalizedPhone(record.phone)}` : "",
      normalizedEmail(record.email) ? `email:${normalizedEmail(record.email)}` : "",
    ].filter(Boolean);
    for (const identity of identities) {
      const previous = seen.get(identity);
      if (previous !== undefined) parent[find(index)] = find(previous);
      seen.set(identity, index);
    }
  });
  const groups = new Map<number, InboxRecord[]>();
  records.forEach((record, index) => {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), record]);
  });
  return [...groups.values()].map((group) => {
    const priority = (record: InboxRecord) => {
      const due = record.dueAt ? Date.parse(record.dueAt) : Infinity;
      return [due <= now ? 0 : 1, due, record.kind === "appointment" ? 0 : 1, -Date.parse(record.date)];
    };
    group.sort((a, b) => {
      const left = priority(a), right = priority(b);
      for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) return left[index] - right[index];
      return a.key.localeCompare(b.key);
    });
    const primary = group[0];
    const sourceVersion = group.map((record) => `${record.key}:${record.updatedAt}`).sort().join("|");
    // A new/changed source record reopens the group rather than hiding a new lead.
    const saved = group.map((record) => actions[record.key])
      .filter((action) => action?.sourceVersion === sourceVersion)
      .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))[0];
    const actionState = saved?.action === "done" ? "done" as const
      : saved?.action === "snooze" && Date.parse(saved.snoozedUntil ?? "") > now ? "snoozed" as const : "open" as const;
    return {
      ...primary,
      phone: primary.phone || group.find((record) => record.phone)?.phone || null,
      email: primary.email || group.find((record) => record.email)?.email || null,
      relatedKeys: group.map((record) => record.key),
      relatedKinds: [...new Set(group.map((record) => record.kind))],
      sourceVersion,
      overdue: Boolean(primary.dueAt && Date.parse(primary.dueAt) < now),
      actionState,
      snoozedUntil: actionState === "snoozed" ? saved.snoozedUntil! : null,
    };
  }).sort((a, b) => Number(b.overdue) - Number(a.overdue)
    || Date.parse(a.dueAt ?? a.date) - Date.parse(b.dueAt ?? b.date));
}

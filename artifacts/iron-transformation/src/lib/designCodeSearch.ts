/** Match a complete public code, retaining leading zeroes. */
export function normalizeDesignCode(value: string) {
  const code = value.normalize("NFKC").trim();
  if (code.length > 100 || !/^[a-z0-9][a-z0-9\s_\p{Pd}]*$/iu.test(code)) return "";
  return code.replace(/[\s_\p{Pd}]+/gu, "").toUpperCase();
}

/** Existing showroom imports store their source code as "CODE · Design name". */
export function designCodeFromTitle(title?: string | null) {
  return title?.trim().match(/^([a-z]+[\s_\p{Pd}]?\d+(?:[_\p{Pd}][a-z0-9]+)*)\s*·\s*\S/iu)?.[1];
}

export type DesignCodeCandidate = {
  code?: string | null;
  sku?: string | null;
  titles?: Array<string | null | undefined>;
  isActive?: boolean;
};

export function matchingDesignCode(query: string, candidate: DesignCodeCandidate) {
  const normalized = normalizeDesignCode(query);
  if (!normalized || candidate.isActive === false) return undefined;
  const codes = [candidate.code, candidate.sku, ...(candidate.titles ?? []).map(designCodeFromTitle)];
  return codes.find((code) => code && normalizeDesignCode(code) === normalized) ?? undefined;
}

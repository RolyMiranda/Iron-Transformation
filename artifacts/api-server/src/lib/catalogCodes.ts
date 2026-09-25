export type SequentialCodeOptions = {
  fallbackPrefix: string;
  fallbackWidth: number;
  prefixPattern?: RegExp;
};

type CodePattern = {
  prefix: string;
  maximum: bigint;
  width: number;
  count: number;
};

/**
 * Returns the next sequential code while preserving the most common existing
 * numeric prefix for the catalog. Existing non-numeric codes are left alone.
 */
export function nextSequentialCatalogCode(
  existingCodes: readonly (string | null | undefined)[],
  options: SequentialCodeOptions,
): string {
  const normalizedCodes = existingCodes.filter((code): code is string => Boolean(code));
  const patterns = new Map<string, CodePattern>();

  for (const code of normalizedCodes) {
    const match = /^(.*?)(\d+)$/.exec(code);
    if (!match) continue;
    const [, prefix, digits] = match;
    if (options.prefixPattern && !options.prefixPattern.test(prefix)) continue;
    const number = BigInt(digits);
    const current = patterns.get(prefix);
    if (current) {
      current.maximum = number > current.maximum ? number : current.maximum;
      current.width = Math.max(current.width, digits.length);
      current.count += 1;
    } else {
      patterns.set(prefix, { prefix, maximum: number, width: digits.length, count: 1 });
    }
  }

  const pattern = [...patterns.values()].sort((left, right) =>
    right.count - left.count
    || (left.maximum === right.maximum ? 0 : left.maximum > right.maximum ? -1 : 1)
    || left.prefix.localeCompare(right.prefix),
  )[0];
  const prefix = pattern
    ? options.prefixPattern?.test(pattern.prefix) ? options.fallbackPrefix : pattern.prefix
    : options.fallbackPrefix;
  const width = pattern?.width ?? options.fallbackWidth;
  const existing = new Set(normalizedCodes.map((code) => code.toLocaleLowerCase()));
  let next = (pattern?.maximum ?? 0n) + 1n;

  while (true) {
    const candidate = `${prefix}${next.toString().padStart(width, "0")}`;
    if (!existing.has(candidate.toLocaleLowerCase())) return candidate;
    next += 1n;
  }
}
import pLimit from "p-limit";
import pRetry, { AbortError } from "p-retry";

export interface BatchOptions {
  concurrency?: number;
  retries?: number;
  minTimeout?: number;
  maxTimeout?: number;
  onProgress?: (completed: number, total: number, item: unknown) => void;
}

export function isRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /429|RATELIMIT_EXCEEDED|quota|rate limit/i.test(message);
}

export async function batchProcess<T, R>(
  items: T[],
  processor: (item: T, index: number) => Promise<R>,
  options: BatchOptions = {},
): Promise<R[]> {
  const {
    concurrency = 1,
    retries = 2,
    minTimeout = 1_000,
    maxTimeout = 8_000,
    onProgress,
  } = options;
  const limit = pLimit(concurrency);
  let completed = 0;

  return Promise.all(items.map((item, index) => limit(() => pRetry(async () => {
    try {
      const result = await processor(item, index);
      completed += 1;
      onProgress?.(completed, items.length, item);
      return result;
    } catch (error) {
      if (isRateLimitError(error)) throw error;
      throw new AbortError(error instanceof Error ? error : new Error(String(error)));
    }
  }, { retries, minTimeout, maxTimeout, factor: 2 }))));
}

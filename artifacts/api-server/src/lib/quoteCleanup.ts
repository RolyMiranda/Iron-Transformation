export async function deleteExpiredRejectedQuotes(): Promise<void> {
  // Rejection is a retained business outcome, not permission to delete history.
  // Keep the export for existing scheduler callers without mutating old records.
}

export function startQuoteCleanupPoller(): void {
  // No retention timer: rejected quotes are preserved until explicit deletion.
}
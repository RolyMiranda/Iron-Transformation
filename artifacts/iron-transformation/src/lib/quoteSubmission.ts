export function wasQuoteSubmissionFiltered(response: unknown): boolean {
  return (
    typeof response === "object" &&
    response !== null &&
    "filtered" in response &&
    response.filtered === true
  );
}
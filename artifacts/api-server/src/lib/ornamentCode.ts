export function formatOrnamentCode(sequenceValue: number | bigint): string {
  return `ORN-${String(sequenceValue).padStart(6, "0")}`;
}
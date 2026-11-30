export const HOME_GATE_LIMIT = 10;
const ROTATION_INTERVAL_MS = 2 * 60 * 60 * 1000;

export function getHomeGateRotationSlot(timestamp = Date.now()) {
  return Math.floor(timestamp / ROTATION_INTERVAL_MS);
}

function seededShuffle<T extends { id: number }>(items: T[], slot: number): T[] {
  let state = 2166136261;
  const seedText = `${slot}:${items.map((item) => item.id).join(",")}`;
  for (let index = 0; index < seedText.length; index += 1) {
    state = Math.imul(state ^ seedText.charCodeAt(index), 16777619);
  }

  const random = () => {
    let value = state += 0x6D2B79F5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function selectHomeGateModels<T extends { id: number }>(items: T[], slot: number): T[] {
  const currentOrder = seededShuffle(items, slot);
  const selected = currentOrder.slice(0, HOME_GATE_LIMIT);
  if (items.length <= HOME_GATE_LIMIT) return selected;

  const previousIds = new Set(seededShuffle(items, slot - 1).slice(0, HOME_GATE_LIMIT).map((item) => item.id));
  if (selected.every((item) => previousIds.has(item.id))) {
    const replacement = currentOrder.slice(HOME_GATE_LIMIT).find((item) => !previousIds.has(item.id));
    if (replacement) selected[HOME_GATE_LIMIT - 1] = replacement;
  }
  return selected;
}

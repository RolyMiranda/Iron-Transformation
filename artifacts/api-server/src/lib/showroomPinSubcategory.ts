type PinScene = { id: string; anchor?: string };
type ScenePin = {
  label: string;
  labelI18n?: { en?: string; es?: string };
  subcategory?: string;
};

export function inferShowroomPinSubcategory(scene: PinScene, pin: ScenePin): string {
  const explicit = pin.subcategory?.trim();
  if (explicit) return explicit;
  if (scene.id === "lobby" || scene.anchor === "main-showroom") return "";

  const label = pin.labelI18n?.en || pin.label;
  const inferred = label
    .replace(/^explore\s+/i, "")
    .replace(/^\d+\s*[·.–—-]\s*/u, "")
    .trim();
  if (!inferred || /^explore$/i.test(inferred) || /^(doors?|gates?|railings?|fencing|lighting)$/i.test(inferred)) {
    return "";
  }
  return inferred;
}

import { createHash } from "node:crypto";

type Pin = { id: string; productIds: number[]; [key: string]: unknown };
type Scene = { id: string; hotspots: Pin[] };
type Presentation = { productId: number; pinIds?: string[]; [key: string]: unknown };
type PinConfig = { scenes: Scene[]; productPresentations: Presentation[] };
export type PinChanges = {
  scenes: Scene[];
  assignments: { productId: number; pinIds: string[] }[];
};

export class LivePinConflict extends Error {}
export class LivePinValidationError extends Error {}

export function livePinRevision(state: unknown) {
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Apply only changed pin fields and explicit memberships; never publish other draft data. */
export function mergeLivePinChanges<T extends PinConfig>(
  base: T, target: T, changes: PinChanges, protectDraft = false,
): T {
  const next = structuredClone(target);
  for (const sceneChange of changes.scenes) {
    const originalScene = base.scenes.find((scene) => scene.id === sceneChange.id);
    const targetScene = next.scenes.find((scene) => scene.id === sceneChange.id);
    if (!originalScene || !targetScene) throw new LivePinConflict("La sala ya no está disponible. Recarga el editor.");
    for (const oldPin of originalScene.hotspots) {
      if (!sceneChange.hotspots.some((pin) => pin.id === oldPin.id)) {
        throw new LivePinValidationError("Para retirar un pin, ocúltalo; no elimines su identificador.");
      }
    }
    for (const pin of sceneChange.hotspots) {
      const original = originalScene.hotspots.find((item) => item.id === pin.id);
      const existing = targetScene.hotspots.find((item) => item.id === pin.id);
      if (!original) {
        if (existing && !equal(existing, pin)) throw new LivePinConflict("El identificador del nuevo pin ya existe en el borrador.");
        if (!existing) targetScene.hotspots.push(structuredClone(pin));
        continue;
      }
      if (equal(original, pin)) continue;
      if (!existing) throw new LivePinConflict("Este pin fue retirado en el borrador. Revisa administración.");
      for (const key of new Set([...Object.keys(original), ...Object.keys(pin)])) {
        if (key === "id" || equal(original[key], pin[key])) continue;
        if (protectDraft && !equal(existing[key], original[key]) && !equal(existing[key], pin[key])) {
          throw new LivePinConflict(`El borrador tiene otro cambio pendiente en ${String(original.label || original.id)}. Revísalo en administración.`);
        }
        if (pin[key] === undefined) delete existing[key];
        else existing[key] = structuredClone(pin[key]);
      }
    }
  }
  for (const assignment of changes.assignments) {
    const original = base.productPresentations.find((item) => item.productId === assignment.productId);
    let presentation = next.productPresentations.find((item) => item.productId === assignment.productId);
    if (protectDraft && !equal(original?.pinIds, presentation?.pinIds)
      && !equal(assignment.pinIds, presentation?.pinIds)) {
      throw new LivePinConflict("Hay otra asignación pendiente para este trabajo en administración.");
    }
    if (!presentation) {
      presentation = { productId: assignment.productId };
      next.productPresentations.push(presentation);
    }
    presentation.pinIds = [...new Set(assignment.pinIds)];
    for (const scene of next.scenes) {
      for (const pin of scene.hotspots) {
        const selected = assignment.pinIds.includes(`${scene.id}:${pin.id}`);
        pin.productIds = pin.productIds.filter((id) => id !== assignment.productId);
        if (selected) pin.productIds.push(assignment.productId);
      }
    }
  }
  return next;
}

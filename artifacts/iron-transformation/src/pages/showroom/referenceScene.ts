import { DEFAULT_DOOR_SLOT, type ShowroomDoorSlot, type ShowroomScene } from "./model";

/**
 * The supplied showroom reference uses a clean main-room photograph
 * (public/images/showroom-reference/showroom-clean.png, copied byte-for-byte).
 * It is applied only while the published main room still uses the stock
 * background, so an admin-customised background is never overridden. Pins keep
 * their ids, categories, products and destinations; only stock coordinates are
 * moved onto the matching objects in the clean photograph.
 */
const STOCK_MAIN_IMAGE = /\/images\/showroom-v5\/scenes\/main-entry-v4\.webp(?:[?#].*)?$/;
export const REFERENCE_MAIN_IMAGE = `${import.meta.env.BASE_URL?.replace(/\/$/, "") || ""}/images/showroom-reference/showroom-clean.png`;

const STOCK_PIN_POSITIONS: Record<string, { from: { x: number; y: number }; to: { x: number; y: number } }> = {
  "lobby-rails": { from: { x: 13, y: 53 }, to: { x: 9.8, y: 60.5 } },
  "lobby-doors": { from: { x: 42, y: 53 }, to: { x: 41.8, y: 61 } },
  "lobby-gates": { from: { x: 69, y: 53 }, to: { x: 74.7, y: 58.8 } },
  "lobby-lights": { from: { x: 91, y: 46 }, to: { x: 97.2, y: 46.5 } },
};

/** Door opening in the clean photograph, as fractions of the image. */
const REFERENCE_DOOR_SLOT: ShowroomDoorSlot = { x: 0.3835, y: 0.403, width: 0.0935, height: 0.285 };

export function usesReferenceMainImage(scene: ShowroomScene | undefined) {
  return Boolean(scene && scene.id === "lobby" && STOCK_MAIN_IMAGE.test(scene.imageUrl)
    && scene.hotspots.every((hotspot) => {
      const stock = STOCK_PIN_POSITIONS[hotspot.id];
      return stock && Math.abs(hotspot.x - stock.from.x) <= 0.5 && Math.abs(hotspot.y - stock.from.y) <= 0.5;
    }));
}

export function withReferenceMainImage(scene: ShowroomScene): ShowroomScene {
  if (!usesReferenceMainImage(scene)) return scene;
  return {
    ...scene,
    imageUrl: REFERENCE_MAIN_IMAGE,
    hotspots: scene.hotspots.map((hotspot) => {
      const stock = STOCK_PIN_POSITIONS[hotspot.id];
      if (!stock || Math.abs(hotspot.x - stock.from.x) > 0.5 || Math.abs(hotspot.y - stock.from.y) > 0.5) return hotspot;
      return { ...hotspot, x: stock.to.x, y: stock.to.y };
    }),
  };
}

export function referenceDoorSlot(scene: ShowroomScene | undefined, slot: ShowroomDoorSlot | undefined): ShowroomDoorSlot | undefined {
  if (!usesReferenceMainImage(scene)) return slot;
  const current = slot ?? DEFAULT_DOOR_SLOT;
  const isStock = (["x", "y", "width", "height"] as const).every((key) => Math.abs(current[key] - DEFAULT_DOOR_SLOT[key]) < 0.002);
  return isStock ? REFERENCE_DOOR_SLOT : current;
}

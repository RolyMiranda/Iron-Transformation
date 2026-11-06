type Product = { id: number; showroomPinId?: string; showroomPinIds?: string[] };
type Presentation = { productId: number; pinIds?: string[]; subcategory?: string };
type Config = {
  productPresentations: Presentation[];
  scenes: { id: string; hotspots: { id: string; productIds: number[] }[] }[];
};

export function removeProductBindings<T extends Config & {
  defaultDoorProductId: number | null;
  interactivePilot?: { productId: number };
  familyAnimations?: { productId: number | null }[];
  productTechnicalDetails?: { productId: number }[];
}>(config: T, productId: number): T {
  return {
    ...config,
    defaultDoorProductId: config.defaultDoorProductId === productId ? null : config.defaultDoorProductId,
    interactivePilot: config.interactivePilot?.productId === productId ? undefined : config.interactivePilot,
    familyAnimations: config.familyAnimations?.filter((item) => item.productId !== productId),
    productTechnicalDetails: config.productTechnicalDetails?.filter((item) => item.productId !== productId),
    productPresentations: config.productPresentations.filter((item) => item.productId !== productId),
    scenes: config.scenes.map((scene) => ({
      ...scene, hotspots: scene.hotspots.map((pin) => ({ ...pin, productIds: pin.productIds.filter((id) => id !== productId) })),
    })),
  };
}

export function assignedProductPins(config: Config, product: Product): string[] {
  const manual = config.productPresentations.find((entry) => entry.productId === product.id)?.pinIds;
  if (manual !== undefined) return [...manual];
  return [...new Set([
    ...(product.showroomPinIds ?? []),
    ...(product.showroomPinId ? [product.showroomPinId] : []),
    ...config.scenes.flatMap((scene) => scene.hotspots
      .filter((pin) => pin.productIds.includes(product.id))
      .map((pin) => `${scene.id}:${pin.id}`)),
  ])];
}

// Explicit [] is intentional: no pin assignment, not "restore AI defaults".
// All other products, presentation fields and scene properties stay intact.
export function replaceProductPins<T extends Config>(config: T, productId: number, pinIds: string[]): T {
  const unique = [...new Set(pinIds)];
  const existing = config.productPresentations.find((entry) => entry.productId === productId);
  const next = { ...existing, productId, pinIds: unique, subcategory: undefined };
  return {
    ...config,
    productPresentations: [
      ...config.productPresentations.filter((entry) => entry.productId !== productId),
      next,
    ],
    scenes: config.scenes.map((scene) => ({
      ...scene,
      hotspots: scene.hotspots.map((pin) => ({
        ...pin,
        productIds: [
          ...pin.productIds.filter((id) => id !== productId),
          ...(unique.includes(`${scene.id}:${pin.id}`) ? [productId] : []),
        ],
      })),
    })),
  };
}

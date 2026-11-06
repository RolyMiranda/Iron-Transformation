type ProductBindings = {
  defaultDoorProductId: number | null;
  interactivePilot?: { productId: number };
  familyAnimations?: Array<{ productId: number | null }>;
  productTechnicalDetails?: Array<{ productId: number }>;
  productPresentations: Array<{ productId: number }>;
  scenes: Array<{ hotspots: Array<{ productIds: number[] }> }>;
};

export function showroomProductSource(productId: number) {
  if (!Number.isSafeInteger(productId) || productId === 0) return null;
  if (productId <= -2_000_000_001) return { type: "portfolio" as const, id: -productId - 2_000_000_000 };
  if (productId > 0) return { type: "product" as const, id: productId };
  const id = Math.floor(-productId / 10);
  if (id < 1) return null;
  switch (-productId % 10) {
    case 1: return { type: "door" as const, id };
    case 2: return { type: "gate" as const, id };
    case 3: return { type: "stair-railing" as const, id };
    case 4: return { type: "fence" as const, id };
    default: return null;
  }
}

/** Remove every binding, not only the currently visible pin. Never mutate snapshots. */
export function removeShowroomProduct<T extends ProductBindings>(config: T, productId: number): T {
  return {
    ...config,
    defaultDoorProductId: config.defaultDoorProductId === productId ? null : config.defaultDoorProductId,
    interactivePilot: config.interactivePilot?.productId === productId ? undefined : config.interactivePilot,
    familyAnimations: config.familyAnimations?.filter((entry) => entry.productId !== productId),
    productTechnicalDetails: config.productTechnicalDetails?.filter((entry) => entry.productId !== productId),
    productPresentations: config.productPresentations.filter((entry) => entry.productId !== productId),
    scenes: config.scenes.map((scene) => ({
      ...scene,
      hotspots: scene.hotspots.map((pin) => ({ ...pin, productIds: pin.productIds.filter((id) => id !== productId) })),
    })),
  };
}

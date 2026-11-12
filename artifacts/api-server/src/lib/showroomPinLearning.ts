export type PinLearningPresentation = { productId: number; pinIds?: string[] | null };
export type PinLearningCatalogItem = { id: number; name: string; category: string; isActive: boolean };
export type PinLearningCandidate = {
  id: string;
  label?: string;
  pinLabel?: string;
  roomName?: string;
  subcategory?: string;
};

export function buildPinCorrectionExamples(
  presentations: PinLearningPresentation[],
  catalog: PinLearningCatalogItem[],
  candidates: PinLearningCandidate[],
  excludedProductId?: number,
  category?: string,
) {
  const allowedPins = new Map(candidates.map((pin) => [
    pin.id,
    `${pin.roomName ? `${pin.roomName} · ` : ""}${pin.label ?? pin.pinLabel ?? pin.subcategory ?? pin.id}`,
  ]));
  const normalizedCategory = category?.trim().toLocaleLowerCase();
  return presentations.flatMap((presentation) => {
    if (
      presentation.productId === excludedProductId
      || !Array.isArray(presentation.pinIds)
      || !presentation.pinIds.length
    ) return [];
    const product = catalog.find((item) => item.id === presentation.productId && item.isActive);
    if (!product || (normalizedCategory && product.category.trim().toLocaleLowerCase() !== normalizedCategory)) return [];
    const assignedPins = [...new Set(presentation.pinIds)]
      .map((pinId) => allowedPins.get(pinId))
      .filter((label): label is string => Boolean(label));
    return assignedPins.length
      ? [{ productName: product.name.slice(0, 100), category: product.category, assignedPins }]
      : [];
  }).slice(0, 6);
}

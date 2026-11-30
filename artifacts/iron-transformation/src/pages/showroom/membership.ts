type MembershipProduct = {
  id: number;
  category: string;
  showroomSubcategory?: string;
  showroomPinId?: string;
  showroomPinIds?: string[];
  showroomManualPinIds?: string[];
};
type MembershipDestination = {
  category: string;
  productIds: number[];
  subcategory?: string;
  showroomPinId?: string;
  familyPinIds?: string[];
  excludedFamilyPinIds?: string[];
};

export function normalizeCategory(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

export function isPedestrianPin(pin: { id?: string; label?: string; subcategory?: string }) {
  return /pedestrian|peatonal|peatonales/.test(
    normalizeCategory([pin.id, pin.label, pin.subcategory].filter(Boolean).join(" ")),
  );
}

export function withShowroomFamilyPins<T extends MembershipDestination>(
  destination: T,
  scenes: { id: string; hotspots: { id: string; label?: string; category: string; subcategory?: string }[] }[],
) {
  if (destination.subcategory?.trim()) return destination;
  const entrance = normalizeCategory(destination.category) === "doors";
  return {
    ...destination,
    familyPinIds: scenes.flatMap((scene) => scene.hotspots
      .filter((pin) => normalizeCategory(pin.category) === normalizeCategory(destination.category)
        && !(entrance && isPedestrianPin(pin)))
      .map((pin) => `${scene.id}:${pin.id}`)),
    excludedFamilyPinIds: entrance
      ? scenes.flatMap((scene) => scene.hotspots.filter(isPedestrianPin).map((pin) => `${scene.id}:${pin.id}`))
      : [],
  };
}

export function productMatchesHotspot(product: MembershipProduct, hotspot: MembershipDestination): boolean {
  const category = (value: string) => {
    const normalized = normalizeCategory(value);
    return normalized === "iron doors" || normalized === "entry doors" ? "doors" : normalized;
  };
  // A whole-family catalog is not a curated list of one room's pin links.
  // Manual corrections still determine the family when they are present.
  if (!hotspot.subcategory?.trim() && hotspot.familyPinIds) {
    if (product.showroomManualPinIds !== undefined) {
      return product.showroomManualPinIds.some((id) => hotspot.familyPinIds!.includes(id));
    }
    if (hotspot.excludedFamilyPinIds?.length) {
      const assigned = [...(product.showroomPinIds ?? []), ...(product.showroomPinId ? [product.showroomPinId] : [])];
      const entranceAssigned = assigned.some((id) => hotspot.familyPinIds!.includes(id));
      const pedestrianAssigned = assigned.some((id) => hotspot.excludedFamilyPinIds!.includes(id));
      if (!entranceAssigned && (pedestrianAssigned || isPedestrianPin({ subcategory: product.showroomSubcategory }))) return false;
    }
    return Boolean(category(hotspot.category))
      && category(hotspot.category) === category(product.category);
  }
  // Synthetic category browsers have no pin identity. A product's primary pin
  // must not exclude it from its own entire family.
  if (!hotspot.showroomPinId && !hotspot.subcategory?.trim() && !hotspot.productIds.length) {
    return Boolean(category(hotspot.category)) && category(hotspot.category) === category(product.category);
  }
  if (product.showroomManualPinIds !== undefined && hotspot.showroomPinId) {
    return product.showroomManualPinIds.includes(hotspot.showroomPinId);
  }
  const explicitlyAssigned = hotspot.productIds.includes(product.id)
    || Boolean(hotspot.showroomPinId && product.showroomPinIds?.includes(hotspot.showroomPinId));
  if (explicitlyAssigned) return true;
  if (product.showroomPinIds?.length && hotspot.showroomPinId
    && !product.showroomPinIds.includes(hotspot.showroomPinId)) return false;
  if (product.showroomPinId && product.showroomPinId !== hotspot.showroomPinId) return false;
  if (!matchesShowroomPinMembership(product.id, hotspot.productIds, product.showroomSubcategory, hotspot.subcategory)) return false;
  const a = category(hotspot.category);
  const b = category(product.category);
  if ((hotspot.productIds.length === 0 || hotspot.subcategory?.trim()) && (!a || !b || a !== b)) return false;
  if (hotspot.subcategory?.trim()) return true;
  return hotspot.productIds.length > 0 || (!!a && !!b && a === b);
}

export function matchesShowroomPinMembership(
  productId: number,
  explicitProductIds: number[],
  productSubcategory: string | undefined,
  targetSubcategory: string | undefined,
): boolean {
  const explicitlyAssigned = explicitProductIds.includes(productId);
  if (explicitProductIds.length > 0 && !explicitlyAssigned) return false;
  const target = targetSubcategory?.trim();
  if (!target || explicitlyAssigned) return true;
  return (productSubcategory ?? "").trim().toLocaleLowerCase() === target.toLocaleLowerCase();
}

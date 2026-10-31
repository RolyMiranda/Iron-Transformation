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

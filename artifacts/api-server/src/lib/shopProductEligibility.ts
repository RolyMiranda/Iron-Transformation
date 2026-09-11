export type ShopOrderItem = {
  productId?: number;
};

/**
 * Coming-soon products are intentionally visible in the Shop catalog, but
 * cannot be used to create, resume, pay, or fulfill an order.
 */
export function hasUpcomingProduct(
  items: readonly ShopOrderItem[],
  upcomingProductIds: ReadonlySet<number>,
): boolean {
  return items.some((item) =>
    typeof item.productId === "number" && upcomingProductIds.has(item.productId),
  );
}
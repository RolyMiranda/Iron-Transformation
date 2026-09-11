export type ProductStateFields = {
  isUpcoming?: boolean;
  isShopItem?: boolean;
  inventoryQuantity?: number | null;
  price?: number | null;
  pricePerFt?: number | null;
};

/**
 * Upcoming products are public previews, never sale-ready inventory. Keep the
 * normalization server-side so direct product mutations cannot leave stale
 * commercial pricing or inventory on a preview.
 */
export function normalizeUpcomingProduct<T extends ProductStateFields>(product: T): T {
  if (!product.isUpcoming) return product;
  return {
    ...product,
    isShopItem: true,
    inventoryQuantity: 0,
    price: null,
    pricePerFt: null,
  };
}

export function hasPositiveSalePrice(product: {
  isUpcoming?: boolean;
  price?: number | null;
}): boolean {
  return Boolean(product.isUpcoming) || (typeof product.price === "number" && product.price > 0);
}
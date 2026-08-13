/**
 * Hand-written React Query mutation hooks for CRUD operations not yet in the
 * Orval-generated client.  Uses the same customFetch pattern as generated hooks.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseMutationOptions, UseMutationResult } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";
import type { ErrorType } from "./custom-fetch";
import type { Product, PortfolioProject } from "./generated/api.schemas";

// ─── Product input ────────────────────────────────────────────────────────────

export interface ProductInput {
  name: string;
  category: string;
  style: string;
  material: string;
  finish: string;
  description?: string | null;
  price?: number | null;
  pricePerFt?: number | null;
  imageUrls?: string[];
  isCustom?: boolean;
  isActive?: boolean;
  specs?: string | null;
  isFeatured?: boolean;
  isShopItem?: boolean;
  shippingPackageType?: string | null;
  shippingWeightOz?: number | null;
  shippingLengthIn?: number | null;
  shippingWidthIn?: number | null;
  shippingHeightIn?: number | null;
  shippingNotes?: string | null;
}

// ─── Create Product ───────────────────────────────────────────────────────────

export const createProduct = (data: ProductInput): Promise<Product> =>
  customFetch<Product>("/api/products", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const useCreateProduct = (
  options?: UseMutationOptions<Product, ErrorType<unknown>, ProductInput>
): UseMutationResult<Product, ErrorType<unknown>, ProductInput> => {
  const qc = useQueryClient();
  return useMutation<Product, ErrorType<unknown>, ProductInput>({
    mutationFn: createProduct,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/products"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

// ─── Update Product ───────────────────────────────────────────────────────────

export interface UpdateProductVars {
  id: number;
  data: Partial<ProductInput>;
}

export const updateProduct = ({ id, data }: UpdateProductVars): Promise<Product> =>
  customFetch<Product>(`/api/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const useUpdateProduct = (
  options?: UseMutationOptions<Product, ErrorType<unknown>, UpdateProductVars>
): UseMutationResult<Product, ErrorType<unknown>, UpdateProductVars> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateProduct,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/products"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};


// ─── Portfolio input ──────────────────────────────────────────────────────────

export interface PortfolioInput {
  title: string;
  type: string;
  style: string;
  material: string;
  city: string;
  description?: string | null;
  challenge?: string | null;
  beforeImages?: string[];
  afterImages?: string[];
  isAwarded?: boolean;
  relatedProductId?: number | null;
}

// ─── Create Portfolio Project ─────────────────────────────────────────────────

export const createPortfolioProject = (data: PortfolioInput): Promise<PortfolioProject> =>
  customFetch<PortfolioProject>("/api/portfolio", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const useCreatePortfolioProject = (
  options?: UseMutationOptions<PortfolioProject, ErrorType<unknown>, PortfolioInput>
): UseMutationResult<PortfolioProject, ErrorType<unknown>, PortfolioInput> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPortfolioProject,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

// ─── Update Portfolio Project ─────────────────────────────────────────────────

export interface UpdatePortfolioVars {
  id: number;
  data: Partial<PortfolioInput>;
}

export const updatePortfolioProject = ({ id, data }: UpdatePortfolioVars): Promise<PortfolioProject> =>
  customFetch<PortfolioProject>(`/api/portfolio/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const useUpdatePortfolioProject = (
  options?: UseMutationOptions<PortfolioProject, ErrorType<unknown>, UpdatePortfolioVars>
): UseMutationResult<PortfolioProject, ErrorType<unknown>, UpdatePortfolioVars> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updatePortfolioProject,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

// ─── Delete Portfolio Project ─────────────────────────────────────────────────

export const deletePortfolioProject = (id: number): Promise<void> =>
  customFetch<void>(`/api/portfolio/${id}`, { method: "DELETE" });

export const useDeletePortfolioProject = (
  options?: UseMutationOptions<void, ErrorType<unknown>, number>
): UseMutationResult<void, ErrorType<unknown>, number> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePortfolioProject,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

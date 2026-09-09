/**
 * Hand-written React Query mutation hooks for CRUD operations not yet in the
 * Orval-generated client.  Uses the same customFetch pattern as generated hooks.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationOptions, UseMutationResult } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";
import type { ErrorType } from "./custom-fetch";
import type { Product, PortfolioProject } from "./generated/api.schemas";

export interface ProductTechnicalSpecs {
  units?: "in" | "cm" | "mm";
  pieceType?: string;
  dimensions?: {
    diameter?: number | null;
    width?: number | null;
    height?: number | null;
    depth?: number | null;
    thickness?: number | null;
  };
  additionalMeasurements?: Array<{ label: string; value: string }>;
  weight?: number | null;
  tolerances?: string | null;
  technicalDescription?: string | null;
  materials?: string[];
  finishes?: string[];
  processes?: string[];
  hardware?: string[];
  fabricationNotes?: string | null;
  installationNotes?: string | null;
  internalNotes?: string | null;
}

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
  pickupOnly?: boolean;
  inventoryQuantity?: number | null;
  shippingPackageType?: string | null;
  shippingWeightOz?: number | null;
  shippingLengthIn?: number | null;
  shippingWidthIn?: number | null;
  shippingHeightIn?: number | null;
  shippingNotes?: string | null;
  sku?: string | null;
  brand?: string | null;
  gtin?: string | null;
  mpn?: string | null;
  identifierExists?: boolean;
  condition?: string;
  availability?: string;
  googleProductCategory?: string | null;
  productType?: string | null;
  merchantShippingLabel?: string | null;
  descriptionEn?: string | null;
  descriptionEs?: string | null;
  technicalSpecs?: ProductTechnicalSpecs | null;
}

export const generateProductDescription = (id: number, language: "en" | "es"): Promise<{ language: string; text: string }> =>
  customFetch<{ language: string; text: string }>(`/api/products/${id}/generate-description`, {
    method: "POST",
    body: JSON.stringify({ language }),
  });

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
  galleryImages?: string[];
  beforeImages?: string[];
  afterImages?: string[];
  isAwarded?: boolean;
  relatedProductId?: number | null;
  collectionSlugs?: string[];
  installationStatus?: "planned" | "in_progress" | "completed";
  completedAt?: string | null;
  mapPublished?: boolean;
  mapAddress?: string | null;
  mapNeighborhood?: string | null;
  mapPostalCodePartial?: string | null;
  mapLatitude?: number | null;
  mapLongitude?: number | null;
  mapTitle?: string | null;
  mapDescription?: string | null;
  mapImageUrl?: string | null;
  googleMapsUrl?: string | null;
  mapSeoTitle?: string | null;
  mapSeoDescription?: string | null;
  pageSlugs?: string[];
}

export interface PortfolioCollection {
  id: number;
  slug: string;
  nameEn: string;
  nameEs: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PortfolioCollectionInput = Pick<PortfolioCollection, "slug" | "nameEn" | "nameEs"> & {
  sortOrder?: number;
  isActive?: boolean;
};

export const listPortfolioCollections = (includeInactive = false): Promise<PortfolioCollection[]> =>
  customFetch<PortfolioCollection[]>(includeInactive ? "/api/portfolio/collections/admin" : "/api/portfolio/collections");

export const useListPortfolioCollections = (includeInactive = false) => {
  return useQuery({
    queryKey: ["/api/portfolio/collections", includeInactive ? "admin" : "public"],
    queryFn: () => listPortfolioCollections(includeInactive),
  });
};

export const createPortfolioCollection = (data: PortfolioCollectionInput): Promise<PortfolioCollection> =>
  customFetch<PortfolioCollection>("/api/portfolio/collections", {
    method: "POST",
    body: JSON.stringify(data),
  });

export interface UpdatePortfolioCollectionVars {
  id: number;
  data: Partial<PortfolioCollectionInput>;
}

export const updatePortfolioCollection = ({ id, data }: UpdatePortfolioCollectionVars): Promise<PortfolioCollection> =>
  customFetch<PortfolioCollection>(`/api/portfolio/collections/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const deletePortfolioCollection = (id: number): Promise<void> =>
  customFetch<void>(`/api/portfolio/collections/${id}`, { method: "DELETE" });

export const useCreatePortfolioCollection = (
  options?: UseMutationOptions<PortfolioCollection, ErrorType<unknown>, PortfolioCollectionInput>,
): UseMutationResult<PortfolioCollection, ErrorType<unknown>, PortfolioCollectionInput> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createPortfolioCollection,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio/collections"] });
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

export const useUpdatePortfolioCollection = (
  options?: UseMutationOptions<PortfolioCollection, ErrorType<unknown>, UpdatePortfolioCollectionVars>,
): UseMutationResult<PortfolioCollection, ErrorType<unknown>, UpdatePortfolioCollectionVars> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updatePortfolioCollection,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio/collections"] });
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

export const useDeletePortfolioCollection = (
  options?: UseMutationOptions<void, ErrorType<unknown>, number>,
): UseMutationResult<void, ErrorType<unknown>, number> => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deletePortfolioCollection,
    onSuccess: (...args) => {
      qc.invalidateQueries({ queryKey: ["/api/portfolio/collections"] });
      qc.invalidateQueries({ queryKey: ["/api/portfolio"] });
      options?.onSuccess?.(...args);
    },
    ...options,
  });
};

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

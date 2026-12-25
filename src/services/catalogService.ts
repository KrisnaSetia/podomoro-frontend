import { INITIAL_PRODUCTS, PRODUCT_CATEGORIES } from "@/src/data/posData";
import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { Product, ProductCategory } from "@/src/types/pos";


export interface CreateProductOptions {
  recordInitialStockAsSaldoAwal?: boolean;
  actorName?: string;
}

// Pastikan field HPP aman (fallback 0) bila backend menyembunyikannya untuk role kasir
export function normalizeApiProduct(raw: Product): Product {
  return {
    ...raw,
    units: (raw.units ?? []).map((u) => ({
      ...u,
      costPrice: typeof u.costPrice === "number" ? u.costPrice : 0,
    })),
    bundles: raw.bundles?.map((b) => ({
      ...b,
      costPrice: typeof b.costPrice === "number" ? b.costPrice : 0,
    })),
    stockByBranch: raw.stockByBranch ?? {},
  };
}

// Konversi struktur Product frontend ke payload backend (variants & bundles pakai unitIndex)
export function mapProductToBackendPayload(
  product: Omit<Product, "id">,
  categoryId?: string,
) {
  const unitIdToIndex = new Map<string, number>();
  product.units.forEach((u, idx) => {
    if (u.id) unitIdToIndex.set(u.id, idx);
  });

  return {
    name: product.name,
    brand: product.brand || undefined,
    barcode: product.barcode || undefined,
    categoryId: categoryId ?? product.category,
    supplierId: product.supplierId || undefined,
    imageUrl:
      product.imageUrl && !product.imageUrl.startsWith("data:")
        ? product.imageUrl
        : undefined,
    isBulk: Boolean(product.isBulk),
    hasVariants: Boolean(product.hasVariants),
    costStatus: product.costStatus ?? "set",
    parentUnitConfig: product.parentUnitConfig ?? undefined,
    minStockBase: product.minStockBase ?? 0,
    units: product.units.map((u) => ({
      label: u.label,
      shortLabel: u.shortLabel,
      baseReferenceLabel: u.baseReferenceLabel,
      conversion: u.conversion,
      barcode: u.barcode || undefined,
      price: u.price,
      costPrice: u.costPrice ?? 0,
      isMandatoryTemplate: Boolean(u.isMandatoryTemplate),
      isParentUnitRow: Boolean(u.isParentUnitRow),
    })),
    variants: (product.variants ?? []).map((v) => ({
      unitIndex: unitIdToIndex.get(v.unitId) ?? 0,
      variantName: v.variantName,
      barcode: v.barcode || undefined,
      price: v.price,
      baseCost: product.variantBaseCost?.[v.variantName] ?? 0,
      isPriceOverridden: Boolean(v.isPriceOverridden),
    })),
    bundles: (product.bundles ?? []).map((b) => ({
      unitIndex: unitIdToIndex.get(b.unitId) ?? 0,
      label: b.label,
      quantityInUnit: b.quantityInUnit,
      baseUnitsDeducted: b.baseUnitsDeducted,
      price: b.price,
      normalPrice: b.normalPrice,
      costPrice: b.costPrice ?? 0,
    })),
  };
}

// ============================================================================
// Endpoint Categories & Products (podomoro-be)
// ============================================================================

export async function listCategoriesApi(): Promise<ProductCategory[]> {
  const res = await apiRequest<{ categories: ProductCategory[] }>(
    API_ENDPOINTS.catalog.categories,
    { method: "GET", authMode: "app" },
  );
  return res.categories;
}

export async function createCategoryApi(
  name: string,
): Promise<ProductCategory> {
  const res = await apiRequest<{ category: ProductCategory }>(
    API_ENDPOINTS.catalog.categories,
    { method: "POST", authMode: "app", body: { name } },
  );
  return res.category;
}

export async function deleteCategoryApi(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.catalog.categoryById(id),
    { method: "DELETE", authMode: "app" },
  );
}

export async function listProductsApi(params?: {
  search?: string;
  categoryId?: string;
  activeOnly?: boolean;
}): Promise<Product[]> {
  const res = await apiRequest<{ products: Product[] }>(
    API_ENDPOINTS.catalog.products,
    { method: "GET", authMode: "app", query: params },
  );
  return (res.products ?? []).map(normalizeApiProduct);
}

export async function createProductApi(
  productInput: Omit<Product, "id">,
): Promise<Product> {
  const res = await apiRequest<{ product: Product }>(
    API_ENDPOINTS.catalog.products,
    {
      method: "POST",
      authMode: "app",
      body: mapProductToBackendPayload(productInput),
    },
  );
  return normalizeApiProduct(res.product);
}

export async function updateProductApi(
  productId: string,
  productInput: Omit<Product, "id">,
): Promise<Product> {
  const res = await apiRequest<{ product: Product }>(
    API_ENDPOINTS.catalog.productById(productId),
    {
      method: "PATCH",
      authMode: "app",
      body: mapProductToBackendPayload(productInput),
    },
  );
  return normalizeApiProduct(res.product);
}

export async function toggleProductActiveApi(
  productId: string,
): Promise<Product> {
  const res = await apiRequest<{ product: Product }>(
    API_ENDPOINTS.catalog.toggleProductActive(productId),
    { method: "PATCH", authMode: "app" },
  );
  return normalizeApiProduct(res.product);
}

// ============================================================================
// Facade Kompatibilitas Sementara (sampai CatalogContext di M4C)
// ============================================================================

export const catalogService = {
  getInitialProducts: () => INITIAL_PRODUCTS,
  getInitialCategories: () => PRODUCT_CATEGORIES,
  fetchProducts: () => listProductsApi(),
  createProduct: (product: Omit<Product, "id">) => createProductApi(product),
  updateProduct: (productId: string, product: Omit<Product, "id">) =>
    updateProductApi(productId, product),
  async updateProductUnitPrices(
    productId: string,
    unitPriceMap: Record<string, number>,
  ) {
    await apiRequest(API_ENDPOINTS.catalog.productById(productId), {
      method: "PATCH",
      authMode: "app",
      body: { unitPriceMap },
    });
  },
  async toggleProductActive(productId: string) {
    await toggleProductActiveApi(productId);
  },
};

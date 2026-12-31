import { resolveImage } from "@/src/services/uploadService";
import type { ApiStockRecord } from "@/src/services/inventoryService";
import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { Product, ProductVariantRow } from "@/src/types/pos";

export interface Category {
  id: string;
  name: string;
}
type ApiProduct = Omit<Product, "category" | "variants" | "stockByBranch"> & {
  categoryId: string;
  categoryName?: string;
  variants?: (ProductVariantRow & { baseCost?: string })[];
};

export function normalizeApiProduct(
  raw: ApiProduct,
  stocks: ApiStockRecord[],
  categories: Category[],
): Product {
  const stockByBranch: Product["stockByBranch"] = {};
  const variantStockByBranch: NonNullable<Product["variantStockByBranch"]> = {};
  const variantBaseCost: Record<string, number> = {};
  for (const row of stocks) {
    if (row.productId !== raw.id) continue;
    stockByBranch[row.branchId] =
      (stockByBranch[row.branchId] ?? 0) + Number(row.qtyBase);
    if (row.variantName)
      (variantStockByBranch[row.variantName] ??= {})[row.branchId] = Number(
        row.qtyBase,
      );
  }
  const units = raw.units
    .map((u) => ({
      ...u,
      barcode: u.barcode ?? "",
      conversion: Number(u.conversion),
      price: Number(u.price),
      costPrice: Number(u.costPrice ?? 0),
    }))
    .sort((a, b) => a.conversion - b.conversion);
  return {
    ...raw,
    barcode: raw.barcode ?? "",
    supplierId: raw.supplierId ?? "",
    brand: raw.brand ?? "",
    category:
      categories.find((c) => c.id === raw.categoryId)?.name ??
      raw.categoryName ??
      "Lainnya",
    minStockBase: Number(raw.minStockBase),
    units,
    stockByBranch,
    variantStockByBranch,
    variantBaseCost,
    variants: raw.variants?.map((v) => {
      if (v.baseCost != null)
        variantBaseCost[v.variantName] = Number(v.baseCost);
      return {
        ...v,
        barcode: v.barcode ?? "",
        unitLabel: units.find((u) => u.id === v.unitId)?.label ?? "",
        price: Number(v.price),
      };
    }),
    bundles: raw.bundles?.map((b) => ({
      ...b,
      price: Number(b.price),
      costPrice: Number(b.costPrice ?? 0),
      quantityInUnit: Number(b.quantityInUnit),
      baseUnitsDeducted: Number(b.baseUnitsDeducted),
      normalPrice: Number(b.normalPrice),
    })),
  };
}

// Konversi struktur Product frontend ke payload backend (variants & bundles pakai unitIndex)
export function mapProductToBackendPayload(
  product: Omit<Product, "id">,
  categoryId: string,
) {
  const unitIdToIndex = new Map<string, number>();
  product.units.forEach((u, idx) => {
    if (u.id) unitIdToIndex.set(u.id, idx);
  });

  return {
    name: product.name,
    brand: product.brand || null,
    barcode: product.barcode || null,
    categoryId,
    supplierId: product.supplierId || null,
    imageUrl: product.imageUrl || null,
    isBulk: Boolean(product.isBulk),
    hasVariants: Boolean(product.hasVariants),
    costStatus: product.costStatus ?? "set",
    parentUnitConfig: product.parentUnitConfig ?? null,
    minStockBase: product.minStockBase ?? 0,
    units: product.units.map((u) => ({
      id: u.id,
      label: u.label,
      shortLabel: u.shortLabel,
      baseReferenceLabel: u.baseReferenceLabel,
      conversion: u.conversion,
      barcode: u.barcode || null,
      price: u.price,
      costPrice: u.costPrice ?? 0,
      isMandatoryTemplate: Boolean(u.isMandatoryTemplate),
      isParentUnitRow: Boolean(u.isParentUnitRow),
    })),
    variants: (product.variants ?? []).map((v) => ({
      unitIndex: unitIdToIndex.get(v.unitId) ?? 0,
      id: v.id,
      variantName: v.variantName,
      barcode: v.barcode || null,
      price: v.price,
      baseCost: product.variantBaseCost?.[v.variantName] ?? 0,
      isPriceOverridden: Boolean(v.isPriceOverridden),
    })),
    bundles: (product.bundles ?? []).map((b) => ({
      unitIndex: unitIdToIndex.get(b.unitId) ?? 0,
      id: b.id,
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

export async function listCategoriesApi(
  signal?: AbortSignal,
): Promise<Category[]> {
  const res = await apiRequest<{ categories: Category[] }>(
    API_ENDPOINTS.catalog.categories,
    { method: "GET", authMode: "app", signal },
  );
  return res.categories;
}

export async function createCategoryApi(name: string): Promise<Category> {
  const res = await apiRequest<{ category: Category }>(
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

export async function listProductsApi(signal?: AbortSignal) {
  return (
    await apiRequest<{ products: ApiProduct[] }>(
      API_ENDPOINTS.catalog.products,
      { signal },
    )
  ).products;
}

export async function patchProductApi(id: string, body: object) {
  return apiRequest<{ product: ApiProduct }>(
    API_ENDPOINTS.catalog.productById(id),
    { method: "PATCH", body },
  );
}

function buildInitialStockRows(product: Omit<Product, "id">) {
  const rows = product.hasVariants
    ? Object.entries(product.variantStockByBranch ?? {}).flatMap(
        ([variantName, byBranch]) =>
          Object.entries(byBranch).map(([branchId, qtyBase]) => ({
            branchId,
            variantName,
            qtyBase,
          })),
      )
    : Object.entries(product.stockByBranch).map(([branchId, qtyBase]) => ({
        branchId,
        variantName: "",
        qtyBase,
      }));
  return rows.filter((row) => row.qtyBase > 0);
}

export async function saveProductApi(
  product: Omit<Product, "id">,
  categoryId: string,
  id?: string,
  options?: { includeInitialStock?: boolean },
) {
  const payload = mapProductToBackendPayload(product, categoryId);
  payload.imageUrl = await resolveImage(product.imageUrl, "products");
  const initialStock = buildInitialStockRows(product);

  if (id) {
    return patchProductApi(
      id,
      options?.includeInitialStock && initialStock.length > 0
        ? { ...payload, initialStock }
        : payload,
    );
  }

  return apiRequest<{ product: ApiProduct }>(API_ENDPOINTS.catalog.products, {
    method: "POST",
    body: {
      ...payload,
      initialStock,
    },
  });
}

export const toggleProductActiveApi = (id: string) =>
  apiRequest(API_ENDPOINTS.catalog.toggleProductActive(id), {
    method: "PATCH",
  });

export const deleteProductApi = (id: string) =>
  apiRequest<{ deleted: boolean }>(API_ENDPOINTS.catalog.productById(id), {
    method: "DELETE",
  });

export const renameCategoryApi = (id: string, name: string) =>
  apiRequest(API_ENDPOINTS.catalog.categoryById(id), {
    method: "PATCH",
    body: { name },
  });

import { useWorkspace } from '@/src/context/StoreHydrationBridge';
import * as api from '@/src/services/catalogService';
import type { Product } from '@/src/types/pos';
import { useSales } from '@/src/context/SalesContext';

export function useCatalog() {
  const {
    data: { products, categories, categoryRows },
    save,
    run,
  } = useWorkspace();
  const { pendingOffline } = useSales();
  function categoryId(name: string) {
    const category = categoryRows.find((c) => c.name === name);
    if (!category) throw new Error('Kategori tidak ditemukan. Muat ulang daftar kategori.');
    return category.id;
  }
  const displayed = pendingOffline.length
    ? products.map((product) => {
        const stockByBranch = { ...product.stockByBranch };
        const variantStockByBranch = { ...product.variantStockByBranch };
        for (const t of pendingOffline)
          for (const i of t.items) {
            if (i.productId !== product.id) continue;
            const qty = i.qty * i.baseUnitsPerQty;
            stockByBranch[t.branchId] = (stockByBranch[t.branchId] ?? 0) - qty;
            if (i.variantName) {
              const row = variantStockByBranch[i.variantName] ?? {};
              variantStockByBranch[i.variantName] = {
                ...row,
                [t.branchId]: (row[t.branchId] ?? 0) - qty,
              };
            }
          }
        return { ...product, stockByBranch, variantStockByBranch };
      })
    : products;
  return {
    products: displayed,
    categories,
    addCategory: (name: string) =>
      save(async () => ({ category: (await api.createCategoryApi(name)).name })),
    renameCategory: (old: string, name: string) =>
      save(async () => {
        await api.renameCategoryApi(categoryId(old), name);
        return { category: name.trim() };
      }),
    deleteCategory: (name: string) =>
      save(async () => {
        await api.deleteCategoryApi(categoryId(name));
        return {};
      }),
    assignProductsToCategory: (name: string, ids: string[]) =>
      run(async () => {
        const id = categoryId(name);
        await Promise.all(
          ids.map((productId) => api.patchProductApi(productId, { categoryId: id }))
        );
        return ids.length;
      }),
    addProduct: (p: Omit<Product, 'id'>) =>
      save(() => api.saveProductApi(p, categoryId(p.category))),
    updateProduct: (
      id: string,
      p: Omit<Product, 'id'>,
      options?: { includeInitialStock?: boolean }
    ) => save(() => api.saveProductApi(p, categoryId(p.category), id, options)),
    updateProductUnitPrices: (
      id: string,
      unitPriceMap: Record<string, number>,
      variantName?: string
    ) => run(() => api.patchProductApi(id, { unitPriceMap, variantName })),
    toggleProductActive: (id: string) => run(() => api.toggleProductActiveApi(id)),
    deleteProduct: (id: string) => run(() => api.deleteProductApi(id)),
  };
}

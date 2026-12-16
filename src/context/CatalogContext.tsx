import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { usePartners } from '@/src/context/PartnerContext';
import { useSettings } from '@/src/context/SettingsContext';
import { DEMO_STORE_ID } from '@/src/data/accounts';
import { sortUnitsByConversionAsc } from '@/src/domain/unitConversion';
import { catalogService } from '@/src/services/catalogService';
import type { Product, ProductCategory, Supplier } from '@/src/types/pos';
import {
  readLocalJson,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
} from '@/src/utils/workspaceStorage';

const DEFAULT_NEW_STORE_CATEGORIES: ProductCategory[] = [
  'Sembako',
  'Minuman',
  'Makanan Instan',
  'Bumbu & Dapur',
  'Kebutuhan Rumah',
  'Lainnya',
];

interface CatalogStoreSlice {
  products: Product[];
  categories: ProductCategory[];
}

function createEmptyCatalogSlice(): CatalogStoreSlice {
  return {
    products: [],
    categories: [...DEFAULT_NEW_STORE_CATEGORIES],
  };
}

export interface CatalogContextValue {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  categories: ProductCategory[];
  addCategory: (
    name: string
  ) => { ok: boolean; error?: string; category?: ProductCategory };
  renameCategory: (
    oldName: ProductCategory,
    newName: string
  ) => { ok: boolean; error?: string; category?: ProductCategory };
  assignProductsToCategory: (
    categoryName: ProductCategory,
    productIds: string[]
  ) => number;
  deleteCategory: (
    categoryName: ProductCategory
  ) => { ok: boolean; error?: string };
  addProduct: (product: Omit<Product, 'id'>) => Product;
  updateProduct: (productId: string, product: Omit<Product, 'id'>) => void;
  updateProductUnitPrices: (
    productId: string,
    unitPriceMap: Record<string, number>,
    variantName?: string
  ) => void;
  toggleProductActive: (productId: string) => void;
  importMokaProducts: (
    newProducts: Omit<Product, 'id'>[],
    newSuppliers: Omit<Supplier, 'id'>[]
  ) => { addedProducts: number; addedSuppliers: number };
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { activeStoreId } = useSettings();
  const {
    suppliers,
    addSuppliersBatch,
    syncSupplierCategoryRename,
    syncSupplierCategoryDelete,
  } = usePartners();

  const [byStore, setByStore] = useState<Record<string, CatalogStoreSlice>>(
    () => {
      const demoSlice: CatalogStoreSlice = {
        products: catalogService.getInitialProducts(),
        categories: catalogService.getInitialCategories(),
      };
      const saved = readLocalJson<Record<string, CatalogStoreSlice>>(
        WORKSPACE_STORAGE_KEYS.CATALOG
      );
      if (saved && typeof saved === 'object') {
        return {
          ...saved,
          [DEMO_STORE_ID]: saved[DEMO_STORE_ID] ?? demoSlice,
        };
      }
      return { [DEMO_STORE_ID]: demoSlice };
    }
  );

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.CATALOG, byStore);
  }, [byStore]);

  const currentSlice = byStore[activeStoreId] ?? {
    products: [],
    categories: DEFAULT_NEW_STORE_CATEGORIES,
  };
  const { products, categories } = currentSlice;

  const setProducts: Dispatch<SetStateAction<Product[]>> = useCallback(
    (action) => {
      setByStore((prev) => {
        const base = prev[activeStoreId] ?? createEmptyCatalogSlice();
        const nextProducts =
          typeof action === 'function' ? action(base.products) : action;
        return {
          ...prev,
          [activeStoreId]: {
            ...base,
            products: nextProducts,
          },
        };
      });
    },
    [activeStoreId]
  );

  const setCategories = useCallback(
    (action: SetStateAction<ProductCategory[]>) => {
      setByStore((prev) => {
        const base = prev[activeStoreId] ?? createEmptyCatalogSlice();
        const nextCategories =
          typeof action === 'function' ? action(base.categories) : action;
        return {
          ...prev,
          [activeStoreId]: {
            ...base,
            categories: nextCategories,
          },
        };
      });
    },
    [activeStoreId]
  );

  const addProduct = useCallback(
    (productInput: Omit<Product, 'id'>): Product => {
      const hasCost =
        productInput.costStatus !== 'pending' &&
        (productInput.units.some((u) => u.costPrice > 0) ||
          (productInput.parentUnitConfig?.totalReferenceCost ?? 0) > 0);
      const created: Product = {
        ...productInput,
        units: sortUnitsByConversionAsc(productInput.units),
        costStatus: productInput.costStatus ?? (hasCost ? 'set' : 'pending'),
        isActive: productInput.isActive ?? true,
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      void catalogService.createProduct(productInput);
      setProducts((prev) => [created, ...prev]);
      return created;
    },
    [setProducts]
  );

  const updateProduct = useCallback(
    (productId: string, productInput: Omit<Product, 'id'>) => {
      void catalogService.updateProduct(productId, productInput);
      setProducts((prev) =>
        prev.map((prod) =>
          prod.id === productId
            ? {
                ...productInput,
                units: sortUnitsByConversionAsc(productInput.units),
                isActive: prod.isActive ?? true,
                id: productId,
              }
            : prod
        )
      );
    },
    [setProducts]
  );

  const updateProductUnitPrices = useCallback(
    (
      productId: string,
      unitPriceMap: Record<string, number>,
      variantName?: string
    ) => {
      void catalogService.updateProductUnitPrices(productId, unitPriceMap);
      setProducts((prev) =>
        prev.map((prod) => {
          if (prod.id !== productId) return prod;
          if (variantName) {
            const lowerTarget = variantName.trim().toLowerCase();
            const updatedVariants = prod.variants?.map((v) => {
              if (v.variantName.trim().toLowerCase() !== lowerTarget) return v;
              const nextPrice = unitPriceMap[v.unitId];
              return nextPrice !== undefined && nextPrice >= 0
                ? {
                    ...v,
                    price: Math.round(nextPrice),
                    isPriceOverridden: true,
                  }
                : v;
            });
            return {
              ...prod,
              variants: updatedVariants,
            };
          }
          const updatedUnits = prod.units.map((u) => {
            const nextPrice = unitPriceMap[u.id];
            return nextPrice !== undefined && nextPrice >= 0
              ? { ...u, price: Math.round(nextPrice) }
              : u;
          });
          const updatedVariants = prod.variants?.map((v) => {
            if (v.isPriceOverridden) return v;
            const nextPrice = unitPriceMap[v.unitId];
            return nextPrice !== undefined && nextPrice >= 0
              ? { ...v, price: Math.round(nextPrice) }
              : v;
          });
          return {
            ...prod,
            units: updatedUnits,
            variants: updatedVariants,
          };
        })
      );
    },
    [setProducts]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      void catalogService.toggleProductActive(productId);
      setProducts((prev) =>
        prev.map((prod) =>
          prod.id === productId
            ? { ...prod, isActive: prod.isActive === false }
            : prod
        )
      );
    },
    [setProducts]
  );

  const addCategory = useCallback(
    (rawName: string) => {
      const cleaned = rawName.trim().replace(/\s+/g, ' ');
      if (!cleaned) {
        return { ok: false, error: 'Nama kategori wajib diisi.' };
      }
      const duplicate = categories.find(
        (c) => c.toLowerCase() === cleaned.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Kategori "${duplicate}" sudah ada (pengecekan tidak membedakan huruf besar/kecil).`,
        };
      }
      setCategories((prev) => [...prev, cleaned]);
      return { ok: true, category: cleaned };
    },
    [categories, setCategories]
  );

  const renameCategory = useCallback(
    (oldName: ProductCategory, rawNewName: string) => {
      const cleaned = rawNewName.trim().replace(/\s+/g, ' ');
      if (!cleaned) {
        return { ok: false, error: 'Nama kategori baru wajib diisi.' };
      }
      if (cleaned === oldName) {
        return { ok: true, category: cleaned };
      }
      const duplicate = categories.find(
        (c) =>
          c.toLowerCase() !== oldName.toLowerCase() &&
          c.toLowerCase() === cleaned.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Kategori "${duplicate}" sudah ada (pengecekan tidak membedakan huruf besar/kecil).`,
        };
      }

      setCategories((prev) =>
        prev.map((c) => (c === oldName ? cleaned : c))
      );
      setProducts((prev) =>
        prev.map((prod) =>
          prod.category === oldName ? { ...prod, category: cleaned } : prod
        )
      );
      syncSupplierCategoryRename(oldName, cleaned);

      return { ok: true, category: cleaned };
    },
    [categories, setCategories, setProducts, syncSupplierCategoryRename]
  );

  const assignProductsToCategory = useCallback(
    (categoryName: ProductCategory, productIds: string[]): number => {
      const targetSet = new Set(productIds);
      if (targetSet.size === 0) return 0;

      let updatedCount = 0;
      setProducts((prev) =>
        prev.map((prod) => {
          if (!targetSet.has(prod.id) || prod.category === categoryName) {
            return prod;
          }
          updatedCount += 1;
          return { ...prod, category: categoryName };
        })
      );
      return updatedCount;
    },
    [setProducts]
  );

  const deleteCategory = useCallback(
    (categoryName: ProductCategory) => {
      const itemCount = products.filter((p) => p.category === categoryName).length;
      if (itemCount > 0) {
        return {
          ok: false,
          error: `Kategori "${categoryName}" masih berisi ${itemCount} barang. Pindahkan semua barang sebelum menghapus kategori.`,
        };
      }
      setCategories((prev) => prev.filter((c) => c !== categoryName));
      syncSupplierCategoryDelete(categoryName);
      return { ok: true };
    },
    [products, setCategories, syncSupplierCategoryDelete]
  );

  const importMokaProducts = useCallback(
    (
      newProducts: Omit<Product, 'id'>[],
      newSuppliers: Omit<Supplier, 'id'>[]
    ) => {
      const createdSuppliers: Supplier[] = [];
      const supplierIdByName: Record<string, string> = {};

      for (const existing of suppliers) {
        supplierIdByName[existing.companyName.toLowerCase()] = existing.id;
      }

      for (const sup of newSuppliers) {
        const key = sup.companyName.toLowerCase();
        if (!supplierIdByName[key]) {
          const id = `sup-moka-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          supplierIdByName[key] = id;
          createdSuppliers.push({ ...sup, id });
        }
      }

      if (createdSuppliers.length > 0) {
        addSuppliersBatch(createdSuppliers);
      }

      const createdProducts: Product[] = newProducts.map((prod, idx) => ({
        ...prod,
        id: `prod-moka-${Date.now()}-${idx}`,
        supplierId:
          supplierIdByName[prod.supplierId.toLowerCase()] ??
          createdSuppliers[0]?.id ??
          suppliers[0]?.id ??
          'sup-umum',
      }));

      setProducts((prev) => [...createdProducts, ...prev]);

      setCategories((prev) => {
        const next = [...prev];
        for (const prod of createdProducts) {
          const cat = prod.category.trim();
          if (cat && !next.some((c) => c.toLowerCase() === cat.toLowerCase())) {
            next.push(cat);
          }
        }
        return next;
      });

      return {
        addedProducts: createdProducts.length,
        addedSuppliers: createdSuppliers.length,
      };
    },
    [suppliers, addSuppliersBatch, setProducts, setCategories]
  );

  return (
    <CatalogContext.Provider
      value={{
        products,
        setProducts,
        categories,
        addCategory,
        renameCategory,
        assignProductsToCategory,
        deleteCategory,
        addProduct,
        updateProduct,
        updateProductUnitPrices,
        toggleProductActive,
        importMokaProducts,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog harus digunakan di dalam CatalogProvider');
  }
  return ctx;
}

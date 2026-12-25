import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useSettings } from "@/src/context/SettingsContext";
import {
  createCustomerApi,
  createSupplierApi,
  createSupplierCompanyApi,
  deleteSupplierApi,
  deleteSupplierCompanyApi,
  updateCustomerApi,
  updateSupplierApi,
  updateSupplierCompanyApi,
  type CreateCustomerInput,
} from "@/src/services/partnerService";
import type {
  Customer,
  ProductCategory,
  Supplier,
  SupplierCompany,
} from "@/src/types/pos";
import {
  readLocalJson,
  WORKSPACE_STORAGE_KEYS,
  writeLocalJson,
} from "@/src/utils/workspaceStorage";

interface PartnerStoreSlice {
  suppliers: Supplier[];
  supplierCompanies: SupplierCompany[];
  customers: Customer[];
}

const EMPTY_PARTNER_SLICE: PartnerStoreSlice = {
  suppliers: [],
  supplierCompanies: [],
  customers: [],
};

export interface PartnerContextValue {
  suppliers: Supplier[];
  supplierCompanies: SupplierCompany[];
  customers: Customer[];
  hydratePartnersFromApi: (payload: {
    storeId: string;
    suppliers?: Supplier[];
    supplierCompanies?: SupplierCompany[];
    customers?: Customer[];
  }) => void;
  addCustomer: (input: CreateCustomerInput) => Customer;
  toggleCustomerActive: (customerId: string) => void;
  addSupplier: (supplier: Omit<Supplier, "id">) => Supplier;
  addSuppliersBatch: (newSuppliers: Supplier[]) => void;
  updateSupplier: (supplierId: string, updated: Omit<Supplier, "id">) => void;
  deleteSupplier: (supplierId: string) => void;
  addSupplierCompany: (name: string) => {
    ok: boolean;
    company?: SupplierCompany;
    error?: string;
  };
  renameSupplierCompany: (
    companyId: string,
    newName: string,
  ) => {
    ok: boolean;
    company?: SupplierCompany;
    error?: string;
  };
  deleteSupplierCompany: (companyId: string) => {
    ok: boolean;
    error?: string;
  };
  syncSupplierCategoryRename: (
    oldName: ProductCategory,
    newName: ProductCategory,
  ) => void;
  syncSupplierCategoryDelete: (categoryName: ProductCategory) => void;
}

const PartnerContext = createContext<PartnerContextValue | null>(null);

export function PartnerProvider({ children }: { children: ReactNode }) {
  const { activeStoreId } = useSettings();

  const [byStore, setByStore] = useState<Record<string, PartnerStoreSlice>>(
    () => {
      const saved = readLocalJson<Record<string, PartnerStoreSlice>>(
        WORKSPACE_STORAGE_KEYS.PARTNERS,
      );
      return saved && typeof saved === "object" ? saved : {};
    },
  );

  useEffect(() => {
    writeLocalJson(WORKSPACE_STORAGE_KEYS.PARTNERS, byStore);
  }, [byStore]);

  const currentSlice = byStore[activeStoreId] ?? EMPTY_PARTNER_SLICE;
  const { suppliers, supplierCompanies, customers } = currentSlice;

  const updateCurrentSlice = useCallback(
    (updater: (slice: PartnerStoreSlice) => PartnerStoreSlice) => {
      setByStore((prev) => {
        const base = prev[activeStoreId] ?? EMPTY_PARTNER_SLICE;
        return {
          ...prev,
          [activeStoreId]: updater(base),
        };
      });
    },
    [activeStoreId],
  );

  const hydratePartnersFromApi = useCallback(
    (payload: {
      storeId: string;
      suppliers?: Supplier[];
      supplierCompanies?: SupplierCompany[];
      customers?: Customer[];
    }) => {
      if (!payload.storeId) return;
      setByStore((prev) => {
        const base = prev[payload.storeId] ?? EMPTY_PARTNER_SLICE;
        return {
          ...prev,
          [payload.storeId]: {
            suppliers: payload.suppliers ?? base.suppliers,
            supplierCompanies:
              payload.supplierCompanies ?? base.supplierCompanies,
            customers: payload.customers ?? base.customers,
          },
        };
      });
    },
    [],
  );

  const addCustomer = useCallback(
    (input: CreateCustomerInput): Customer => {
      const tempId = `cust-${Date.now()}`;
      const optimistic: Customer = {
        name: input.name,
        phone: input.phone,
        type: input.type,
        originBranchId: input.originBranchId,
        id: tempId,
        segment: input.type === "Grosir" ? "Langganan" : "Reguler",
        initialMonthlySpend: 0,
        frequentProductIds: [],
        isActive: true,
      };
      updateCurrentSlice((slice) => ({
        ...slice,
        customers: [optimistic, ...slice.customers],
      }));

      void createCustomerApi(input)
        .then((created) => {
          updateCurrentSlice((slice) => ({
            ...slice,
            customers: slice.customers.map((c) =>
              c.id === tempId ? created : c,
            ),
          }));
        })
        .catch(() => {});

      return optimistic;
    },
    [updateCurrentSlice],
  );

  const toggleCustomerActive = useCallback(
    (customerId: string) => {
      const target = customers.find((c) => c.id === customerId);
      const nextIsActive = target ? target.isActive === false : true;
      void updateCustomerApi(customerId, { isActive: nextIsActive }).catch(
        () => {},
      );
      updateCurrentSlice((slice) => ({
        ...slice,
        customers: slice.customers.map((c) =>
          c.id === customerId ? { ...c, isActive: nextIsActive } : c,
        ),
      }));
    },
    [customers, updateCurrentSlice],
  );

  const addSupplierCompany = useCallback(
    (
      name: string,
    ): { ok: boolean; company?: SupplierCompany; error?: string } => {
      const cleaned = name.trim();
      if (!cleaned) {
        return { ok: false, error: "Nama perusahaan tidak boleh kosong." };
      }
      const existing = supplierCompanies.find(
        (c) => c.name.toLowerCase() === cleaned.toLowerCase(),
      );
      if (existing) {
        return {
          ok: false,
          error: `Perusahaan "${existing.name}" sudah terdaftar.`,
        };
      }
      const tempId = `comp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const optimistic: SupplierCompany = { id: tempId, name: cleaned };
      updateCurrentSlice((slice) => ({
        ...slice,
        supplierCompanies: [...slice.supplierCompanies, optimistic],
      }));

      void createSupplierCompanyApi(cleaned)
        .then((created) => {
          updateCurrentSlice((slice) => ({
            ...slice,
            supplierCompanies: slice.supplierCompanies.map((c) =>
              c.id === tempId ? created : c,
            ),
          }));
        })
        .catch(() => {});

      return { ok: true, company: optimistic };
    },
    [supplierCompanies, updateCurrentSlice],
  );

  const renameSupplierCompany = useCallback(
    (
      companyId: string,
      newName: string,
    ): { ok: boolean; company?: SupplierCompany; error?: string } => {
      const cleaned = newName.trim().replace(/\s+/g, " ");
      if (!cleaned) {
        return { ok: false, error: "Nama perusahaan tidak boleh kosong." };
      }
      const target = supplierCompanies.find((c) => c.id === companyId);
      if (!target) {
        return { ok: false, error: "Perusahaan tidak ditemukan." };
      }
      const duplicate = supplierCompanies.find(
        (c) =>
          c.id !== companyId && c.name.toLowerCase() === cleaned.toLowerCase(),
      );
      if (duplicate) {
        return {
          ok: false,
          error: `Perusahaan "${duplicate.name}" sudah terdaftar.`,
        };
      }
      const updatedCompany: SupplierCompany = { ...target, name: cleaned };
      void updateSupplierCompanyApi(companyId, cleaned).catch(() => {});
      updateCurrentSlice((slice) => ({
        ...slice,
        supplierCompanies: slice.supplierCompanies.map((c) =>
          c.id === companyId ? updatedCompany : c,
        ),
        suppliers: slice.suppliers.map((sup) =>
          sup.companyId === companyId ||
          sup.companyName.toLowerCase() === target.name.toLowerCase()
            ? { ...sup, companyId, companyName: cleaned }
            : sup,
        ),
      }));
      return { ok: true, company: updatedCompany };
    },
    [supplierCompanies, updateCurrentSlice],
  );

  const deleteSupplierCompany = useCallback(
    (companyId: string): { ok: boolean; error?: string } => {
      const target = supplierCompanies.find((c) => c.id === companyId);
      if (!target) {
        return { ok: false, error: "Perusahaan tidak ditemukan." };
      }
      const linkedSales = suppliers.filter(
        (sup) =>
          sup.companyId === companyId ||
          sup.companyName.toLowerCase() === target.name.toLowerCase(),
      );
      if (linkedSales.length > 0) {
        return {
          ok: false,
          error: `Perusahaan "${target.name}" masih terhubung dengan ${linkedSales.length} kontak sales. Hapus atau pindahkan kontak sales terkait terlebih dahulu.`,
        };
      }
      void deleteSupplierCompanyApi(companyId).catch(() => {});
      updateCurrentSlice((slice) => ({
        ...slice,
        supplierCompanies: slice.supplierCompanies.filter(
          (c) => c.id !== companyId,
        ),
      }));
      return { ok: true };
    },
    [supplierCompanies, suppliers, updateCurrentSlice],
  );

  const addSupplier = useCallback(
    (supplierInput: Omit<Supplier, "id">): Supplier => {
      const tempId = `sup-${Date.now()}`;
      const optimistic: Supplier = { ...supplierInput, id: tempId };
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: [optimistic, ...slice.suppliers],
      }));

      void createSupplierApi(supplierInput)
        .then((created) => {
          updateCurrentSlice((slice) => ({
            ...slice,
            suppliers: slice.suppliers.map((s) =>
              s.id === tempId ? created : s,
            ),
          }));
        })
        .catch(() => {});

      return optimistic;
    },
    [updateCurrentSlice],
  );

  const addSuppliersBatch = useCallback(
    (newSuppliers: Supplier[]) => {
      if (newSuppliers.length === 0) return;
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: [...newSuppliers, ...slice.suppliers],
      }));
    },
    [updateCurrentSlice],
  );

  const updateSupplier = useCallback(
    (supplierId: string, updated: Omit<Supplier, "id">) => {
      void updateSupplierApi(supplierId, updated).catch(() => {});
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.map((sup) =>
          sup.id === supplierId ? { ...updated, id: supplierId } : sup,
        ),
      }));
    },
    [updateCurrentSlice],
  );

  const deleteSupplier = useCallback(
    (supplierId: string) => {
      void deleteSupplierApi(supplierId).catch(() => {});
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.filter((sup) => sup.id !== supplierId),
      }));
    },
    [updateCurrentSlice],
  );

  const syncSupplierCategoryRename = useCallback(
    (oldName: ProductCategory, newName: ProductCategory) => {
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.map((sup) => ({
          ...sup,
          categories: sup.categories.map((c) => (c === oldName ? newName : c)),
        })),
      }));
    },
    [updateCurrentSlice],
  );

  const syncSupplierCategoryDelete = useCallback(
    (categoryName: ProductCategory) => {
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.map((sup) => ({
          ...sup,
          categories: sup.categories.filter((c) => c !== categoryName),
        })),
      }));
    },
    [updateCurrentSlice],
  );

  return (
    <PartnerContext.Provider
      value={{
        suppliers,
        supplierCompanies,
        customers,
        hydratePartnersFromApi,
        addCustomer,
        toggleCustomerActive,
        addSupplier,
        addSuppliersBatch,
        updateSupplier,
        deleteSupplier,
        addSupplierCompany,
        renameSupplierCompany,
        deleteSupplierCompany,
        syncSupplierCategoryRename,
        syncSupplierCategoryDelete,
      }}
    >
      {children}
    </PartnerContext.Provider>
  );
}

export function usePartners(): PartnerContextValue {
  const ctx = useContext(PartnerContext);
  if (!ctx) {
    throw new Error("usePartners harus digunakan di dalam PartnerProvider");
  }
  return ctx;
}

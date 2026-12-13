import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useSettings } from '@/src/context/SettingsContext';
import { DEMO_STORE_ID } from '@/src/data/accounts';
import {
  partnerService,
  type CreateCustomerInput,
} from '@/src/services/partnerService';
import type {
  Customer,
  ProductCategory,
  Supplier,
  SupplierCompany,
} from '@/src/types/pos';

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
  addCustomer: (input: CreateCustomerInput) => Customer;
  toggleCustomerActive: (customerId: string) => void;
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier;
  addSuppliersBatch: (newSuppliers: Supplier[]) => void;
  updateSupplier: (supplierId: string, updated: Omit<Supplier, 'id'>) => void;
  deleteSupplier: (supplierId: string) => void;
  addSupplierCompany: (name: string) => {
    ok: boolean;
    company?: SupplierCompany;
    error?: string;
  };
  syncSupplierCategoryRename: (
    oldName: ProductCategory,
    newName: ProductCategory
  ) => void;
  syncSupplierCategoryDelete: (categoryName: ProductCategory) => void;
}

const PartnerContext = createContext<PartnerContextValue | null>(null);

export function PartnerProvider({ children }: { children: ReactNode }) {
  const { activeStoreId } = useSettings();

  const [byStore, setByStore] = useState<Record<string, PartnerStoreSlice>>(
    () => ({
      [DEMO_STORE_ID]: {
        suppliers: partnerService.getInitialSuppliers(),
        supplierCompanies: partnerService.getInitialSupplierCompanies(),
        customers: partnerService.getInitialCustomers(),
      },
    })
  );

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
    [activeStoreId]
  );

  const addCustomer = useCallback(
    (input: CreateCustomerInput): Customer => {
      const created: Customer = {
        name: input.name,
        phone: input.phone,
        type: input.type,
        originBranchId: input.originBranchId,
        id: `cust-${Date.now()}`,
        segment: input.type === 'Grosir' ? 'Langganan' : 'Reguler',
        initialMonthlySpend: 0,
        frequentProductIds: [],
        isActive: true,
      };
      void partnerService.createCustomer(input);
      updateCurrentSlice((slice) => ({
        ...slice,
        customers: [created, ...slice.customers],
      }));
      return created;
    },
    [updateCurrentSlice]
  );

  const toggleCustomerActive = useCallback(
    (customerId: string) => {
      void partnerService.toggleCustomerActive(customerId);
      updateCurrentSlice((slice) => ({
        ...slice,
        customers: slice.customers.map((c) =>
          c.id === customerId ? { ...c, isActive: c.isActive === false } : c
        ),
      }));
    },
    [updateCurrentSlice]
  );

  const addSupplierCompany = useCallback(
    (
      name: string
    ): { ok: boolean; company?: SupplierCompany; error?: string } => {
      const cleaned = name.trim();
      if (!cleaned) {
        return { ok: false, error: 'Nama perusahaan tidak boleh kosong.' };
      }
      const existing = supplierCompanies.find(
        (c) => c.name.toLowerCase() === cleaned.toLowerCase()
      );
      if (existing) {
        return {
          ok: false,
          error: `Perusahaan "${existing.name}" sudah terdaftar.`,
        };
      }
      const created: SupplierCompany = {
        id: `comp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: cleaned,
      };
      updateCurrentSlice((slice) => ({
        ...slice,
        supplierCompanies: [...slice.supplierCompanies, created],
      }));
      return { ok: true, company: created };
    },
    [supplierCompanies, updateCurrentSlice]
  );

  const addSupplier = useCallback(
    (supplierInput: Omit<Supplier, 'id'>): Supplier => {
      const created: Supplier = {
        ...supplierInput,
        id: `sup-${Date.now()}`,
      };
      void partnerService.createSupplier(supplierInput);
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: [created, ...slice.suppliers],
      }));
      return created;
    },
    [updateCurrentSlice]
  );

  const addSuppliersBatch = useCallback(
    (newSuppliers: Supplier[]) => {
      if (newSuppliers.length === 0) return;
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: [...newSuppliers, ...slice.suppliers],
      }));
    },
    [updateCurrentSlice]
  );

  const updateSupplier = useCallback(
    (supplierId: string, updated: Omit<Supplier, 'id'>) => {
      void partnerService.updateSupplier(supplierId, updated);
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.map((sup) =>
          sup.id === supplierId ? { ...updated, id: supplierId } : sup
        ),
      }));
    },
    [updateCurrentSlice]
  );

  const deleteSupplier = useCallback(
    (supplierId: string) => {
      void partnerService.deleteSupplier(supplierId);
      updateCurrentSlice((slice) => ({
        ...slice,
        suppliers: slice.suppliers.filter((sup) => sup.id !== supplierId),
      }));
    },
    [updateCurrentSlice]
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
    [updateCurrentSlice]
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
    [updateCurrentSlice]
  );

  return (
    <PartnerContext.Provider
      value={{
        suppliers,
        supplierCompanies,
        customers,
        addCustomer,
        toggleCustomerActive,
        addSupplier,
        addSuppliersBatch,
        updateSupplier,
        deleteSupplier,
        addSupplierCompany,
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
    throw new Error('usePartners harus digunakan di dalam PartnerProvider');
  }
  return ctx;
}

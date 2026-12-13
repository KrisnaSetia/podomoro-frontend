import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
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
  const [suppliers, setSuppliers] = useState<Supplier[]>(() =>
    partnerService.getInitialSuppliers()
  );
  const [supplierCompanies, setSupplierCompanies] = useState<SupplierCompany[]>(
    () => partnerService.getInitialSupplierCompanies()
  );
  const [customers, setCustomers] = useState<Customer[]>(() =>
    partnerService.getInitialCustomers()
  );

  const addCustomer = useCallback((input: CreateCustomerInput): Customer => {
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
    setCustomers((prev) => [created, ...prev]);
    return created;
  }, []);

  const toggleCustomerActive = useCallback((customerId: string) => {
    void partnerService.toggleCustomerActive(customerId);
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId ? { ...c, isActive: c.isActive === false } : c
      )
    );
  }, []);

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
      setSupplierCompanies((prev) => [...prev, created]);
      return { ok: true, company: created };
    },
    [supplierCompanies]
  );

  const addSupplier = useCallback((supplierInput: Omit<Supplier, 'id'>): Supplier => {
    const created: Supplier = {
      ...supplierInput,
      id: `sup-${Date.now()}`,
    };
    void partnerService.createSupplier(supplierInput);
    setSuppliers((prev) => [created, ...prev]);
    return created;
  }, []);

  const addSuppliersBatch = useCallback((newSuppliers: Supplier[]) => {
    if (newSuppliers.length === 0) return;
    setSuppliers((prev) => [...newSuppliers, ...prev]);
  }, []);

  const updateSupplier = useCallback(
    (supplierId: string, updated: Omit<Supplier, 'id'>) => {
      void partnerService.updateSupplier(supplierId, updated);
      setSuppliers((prev) =>
        prev.map((sup) =>
          sup.id === supplierId ? { ...updated, id: supplierId } : sup
        )
      );
    },
    []
  );

  const deleteSupplier = useCallback((supplierId: string) => {
    void partnerService.deleteSupplier(supplierId);
    setSuppliers((prev) => prev.filter((sup) => sup.id !== supplierId));
  }, []);

  const syncSupplierCategoryRename = useCallback(
    (oldName: ProductCategory, newName: ProductCategory) => {
      setSuppliers((prev) =>
        prev.map((sup) => ({
          ...sup,
          categories: sup.categories.map((c) => (c === oldName ? newName : c)),
        }))
      );
    },
    []
  );

  const syncSupplierCategoryDelete = useCallback(
    (categoryName: ProductCategory) => {
      setSuppliers((prev) =>
        prev.map((sup) => ({
          ...sup,
          categories: sup.categories.filter((c) => c !== categoryName),
        }))
      );
    },
    []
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

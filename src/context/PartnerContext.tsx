import { useWorkspace, errorMessage } from '@/src/context/StoreHydrationBridge';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import * as api from '@/src/services/partnerService';
import type { Supplier } from '@/src/types/pos';

export function usePartners() {
  const {
    data: { customers, suppliers, supplierCompanies },
    save,
    run,
    mutate,
  } = useWorkspace();
  const { showToast } = useUiFeedback();
  return {
    customers,
    suppliers,
    supplierCompanies,
    async addCustomer(input: api.CreateCustomerInput) {
      try {
        return await mutate(() => api.createCustomerApi(input));
      } catch (e) {
        showToast('error', errorMessage(e));
        return null;
      }
    },
    toggleCustomerActive: (id: string) =>
      run(() =>
        api.updateCustomerApi(id, {
          isActive: customers.find((c) => c.id === id)?.isActive === false,
        })
      ),
    addSupplierCompany: (name: string) =>
      save(async () => ({ company: await api.createSupplierCompanyApi(name) })),
    renameSupplierCompany: (id: string, name: string) =>
      save(async () => ({ company: await api.updateSupplierCompanyApi(id, name) })),
    deleteSupplierCompany: (id: string) =>
      save(async () => {
        await api.deleteSupplierCompanyApi(id);
        return {};
      }),
    addSupplier: (input: Omit<Supplier, 'id'>) => run(() => api.createSupplierApi(input)),
    updateSupplier: (id: string, input: Partial<Supplier>) =>
      run(() => api.updateSupplierApi(id, input)),
    deleteSupplier: (id: string) => run(() => api.deleteSupplierApi(id)),
  };
}

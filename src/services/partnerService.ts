import {
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIER_COMPANIES,
  INITIAL_SUPPLIERS,
} from '@/src/data/posData';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { Customer, Supplier, SupplierCompany } from '@/src/types/pos';

export type CreateCustomerInput = Omit<
  Customer,
  'id' | 'frequentProductIds' | 'segment' | 'initialMonthlySpend'
>;

export interface IPartnerService {
  getInitialSuppliers: () => Supplier[];
  getInitialSupplierCompanies: () => SupplierCompany[];
  getInitialCustomers: () => Customer[];
  createSupplier: (input: Omit<Supplier, 'id'>) => Promise<Supplier>;
  updateSupplier: (
    supplierId: string,
    input: Omit<Supplier, 'id'>
  ) => Promise<Supplier>;
  deleteSupplier: (supplierId: string) => Promise<void>;
  createCustomer: (input: CreateCustomerInput) => Promise<Customer>;
  toggleCustomerActive: (customerId: string) => Promise<void>;
}

const mockPartnerService: IPartnerService = {
  getInitialSuppliers: () => INITIAL_SUPPLIERS,
  getInitialSupplierCompanies: () => INITIAL_SUPPLIER_COMPANIES,
  getInitialCustomers: () => INITIAL_CUSTOMERS,

  async createSupplier(input) {
    return { ...input, id: `sup-${Date.now()}` };
  },

  async updateSupplier(supplierId, input) {
    return { ...input, id: supplierId };
  },

  async deleteSupplier() {
    // Mock: ditangani oleh state domain lokal
  },

  async createCustomer(input) {
    return {
      ...input,
      id: `cust-${Date.now()}`,
      segment: input.type === 'Grosir' ? 'Langganan' : 'Reguler',
      initialMonthlySpend: 0,
      frequentProductIds: [],
      isActive: true,
    };
  },

  async toggleCustomerActive() {
    // Mock: ditangani oleh state domain lokal
  },
};

const apiPartnerService: IPartnerService = {
  ...mockPartnerService,

  async createSupplier(input) {
    return apiRequest<Supplier>(API_ENDPOINTS.partners.suppliers, {
      method: 'POST',
      body: input,
    });
  },

  async updateSupplier(supplierId, input) {
    return apiRequest<Supplier>(API_ENDPOINTS.partners.supplierById(supplierId), {
      method: 'PUT',
      body: input,
    });
  },

  async deleteSupplier(supplierId) {
    await apiRequest(API_ENDPOINTS.partners.supplierById(supplierId), {
      method: 'DELETE',
    });
  },

  async createCustomer(input) {
    return apiRequest<Customer>(API_ENDPOINTS.partners.customers, {
      method: 'POST',
      body: input,
    });
  },

  async toggleCustomerActive(customerId) {
    await apiRequest(API_ENDPOINTS.partners.toggleCustomerActive(customerId), {
      method: 'PATCH',
    });
  },
};

export const partnerService: IPartnerService =
  DATA_SOURCE_MODE === 'api' ? apiPartnerService : mockPartnerService;

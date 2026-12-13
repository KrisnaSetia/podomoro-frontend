/**
 * Kontrak konstanta endpoint REST API Backend (PostgreSQL 16 + On-Premise Mini PC).
 * Seluruh service layer memakai konstanta ini saat DATA_SOURCE_MODE === 'api'.
 */
export const API_ENDPOINTS = {
  auth: {
    login: '/api/v1/auth/login',
    verifyPin: '/api/v1/auth/verify-pin',
    users: '/api/v1/users',
    toggleUserActive: (userId: string) => `/api/v1/users/${userId}/toggle-active`,
  },
  branches: {
    list: '/api/v1/branches',
    settings: (branchId: string) => `/api/v1/branches/${branchId}/settings`,
  },
  catalog: {
    products: '/api/v1/products',
    productById: (productId: string) => `/api/v1/products/${productId}`,
    productPrices: (productId: string) => `/api/v1/products/${productId}/prices`,
    toggleProductActive: (productId: string) =>
      `/api/v1/products/${productId}/toggle-active`,
    categories: '/api/v1/categories',
  },
  inventory: {
    stocks: '/api/v1/stocks',
    movements: '/api/v1/stock-movements',
    receive: '/api/v1/stocks/receive',
    opname: '/api/v1/stocks/opname',
    transfers: '/api/v1/stock-transfers',
    receiveTransfer: (transferId: string) =>
      `/api/v1/stock-transfers/${transferId}/receive`,
  },
  pos: {
    transactions: '/api/v1/pos/transactions',
    syncBatch: '/api/v1/pos/sync-batch',
    returnVoid: (transactionId: string) =>
      `/api/v1/transactions/${transactionId}/return`,
    history: '/api/v1/transactions',
  },
  partners: {
    suppliers: '/api/v1/suppliers',
    supplierById: (supplierId: string) => `/api/v1/suppliers/${supplierId}`,
    supplierCompanies: '/api/v1/supplier-companies',
    customers: '/api/v1/customers',
    toggleCustomerActive: (customerId: string) =>
      `/api/v1/customers/${customerId}/toggle-active`,
  },
  settings: {
    discountPresets: '/api/v1/settings/discount-presets',
    maxCustomAmount: '/api/v1/settings/max-custom-amount',
    reviewFlags: '/api/v1/admin/review-flags',
    resolveReviewFlag: (flagId: string) =>
      `/api/v1/admin/review-flags/${flagId}/resolve`,
  },
  analytics: {
    summary: '/api/v1/analytics/summary',
  },
  health: '/api/v1/health',
} as const;

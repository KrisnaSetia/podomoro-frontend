/**
 * Kontrak konstanta endpoint REST API Backend (podomoro-be — Fase 5A Local Hybrid Dev).
 */
export const API_ENDPOINTS = {
  health: "/api/v1/health",
  stores: {
    register: "/api/v1/stores/register",
    current: "/api/v1/store",
  },
  auth: {
    ownerContext: "/api/v1/auth/owner-context",
    accountLogin: "/api/v1/auth/account-login",
    verifyPin: "/api/v1/auth/verify-pin",
    logout: "/api/v1/auth/logout",
  },
  devices: {
    list: "/api/v1/devices",
    bindOwner: "/api/v1/devices/bind-owner",
    activate: "/api/v1/devices/activate",
    meAccounts: "/api/v1/devices/me/accounts",
    revoke: (deviceId: string) => `/api/v1/devices/${deviceId}/revoke`,
    activationCodes: "/api/v1/devices/activation-codes",
    activationCodeById: (id: string) =>
      `/api/v1/devices/activation-codes/${id}`,
  },
  branches: {
    list: "/api/v1/branches",
    byId: (branchId: string) => `/api/v1/branches/${branchId}`,
    settings: (branchId: string) => `/api/v1/branches/${branchId}/settings`,
  },
  users: {
    list: "/api/v1/users",
    byId: (userId: string) => `/api/v1/users/${userId}`,
    toggleActive: (userId: string) => `/api/v1/users/${userId}/toggle-active`,
  },
  uploads: {
    image: "/api/v1/uploads/image",
  },
  catalog: {
    categories: "/api/v1/categories",
    categoryById: (id: string) => `/api/v1/categories/${id}`,
    products: "/api/v1/products",
    productById: (productId: string) => `/api/v1/products/${productId}`,
    toggleProductActive: (productId: string) =>
      `/api/v1/products/${productId}/toggle-active`,
    // TODO(transisi M4): hapus setelah catalogService.ts pakai PATCH /products/:id
    productPrices: (productId: string) => `/api/v1/products/${productId}`,
  },
  inventory: {
    stocks: "/api/v1/stocks",
    movements: "/api/v1/stock-movements",
    receive: "/api/v1/stocks/receive",
    transfers: "/api/v1/stock-transfers",
    // TODO(transisi M4): hapus setelah inventoryService.ts menyembunyikan fitur opname
    opname: "/api/v1/stocks/opname",
  },
  partners: {
    supplierCompanies: "/api/v1/supplier-companies",
    supplierCompanyById: (id: string) => `/api/v1/supplier-companies/${id}`,
    suppliers: "/api/v1/suppliers",
    supplierById: (supplierId: string) => `/api/v1/suppliers/${supplierId}`,
    customers: "/api/v1/customers",
    customerById: (customerId: string) => `/api/v1/customers/${customerId}`,
    // TODO(transisi M4): hapus setelah partnerService.ts pakai PATCH /customers/:id
    toggleCustomerActive: (customerId: string) =>
      `/api/v1/customers/${customerId}`,
  },
  pos: {
    locks: "/api/v1/pos/locks",
    acquireLock: "/api/v1/pos/locks/acquire",
    heartbeatLock: "/api/v1/pos/locks/heartbeat",
    releaseLock: "/api/v1/pos/locks/release",
    transactions: "/api/v1/pos/transactions",
    syncBatch: "/api/v1/pos/sync-batch",
    history: "/api/v1/transactions",
    revise: (transactionId: string) =>
      `/api/v1/transactions/${transactionId}/revise`,
    returnVoid: (transactionId: string) =>
      `/api/v1/transactions/${transactionId}/return`,
  },
  settings: {
    discountPresets: "/api/v1/settings/discount-presets",
    discountPresetById: (id: string) =>
      `/api/v1/settings/discount-presets/${id}`,
    maxCustomAmount: "/api/v1/settings/max-custom-amount",
    reviewFlags: "/api/v1/admin/review-flags",
    resolveReviewFlag: (flagId: string) =>
      `/api/v1/admin/review-flags/${flagId}/resolve`,
  },
  analytics: {
    summary: "/api/v1/analytics/summary",
  },
} as const;

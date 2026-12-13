import { INITIAL_PRODUCTS, PRODUCT_CATEGORIES } from '@/src/data/posData';
import { apiRequest, DATA_SOURCE_MODE } from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { Product, ProductCategory } from '@/src/types/pos';

export interface CreateProductOptions {
  recordInitialStockAsSaldoAwal?: boolean;
  actorName?: string;
}

export interface ICatalogService {
  getInitialProducts: () => Product[];
  getInitialCategories: () => ProductCategory[];
  fetchProducts: () => Promise<Product[]>;
  createProduct: (
    product: Omit<Product, 'id'>,
    options?: CreateProductOptions
  ) => Promise<Product>;
  updateProduct: (
    productId: string,
    product: Omit<Product, 'id'>
  ) => Promise<Product>;
  updateProductUnitPrices: (
    productId: string,
    unitPriceMap: Record<string, number>
  ) => Promise<void>;
  toggleProductActive: (productId: string) => Promise<void>;
}

const mockCatalogService: ICatalogService = {
  getInitialProducts: () => INITIAL_PRODUCTS,
  getInitialCategories: () => PRODUCT_CATEGORIES,

  async fetchProducts() {
    return INITIAL_PRODUCTS;
  },

  async createProduct(productInput) {
    const hasCost =
      productInput.costStatus !== 'pending' &&
      (productInput.units.some((u) => u.costPrice > 0) ||
        (productInput.parentUnitConfig?.totalReferenceCost ?? 0) > 0);
    return {
      ...productInput,
      costStatus: productInput.costStatus ?? (hasCost ? 'set' : 'pending'),
      isActive: productInput.isActive ?? true,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
  },

  async updateProduct(productId, productInput) {
    return { ...productInput, id: productId };
  },

  async updateProductUnitPrices() {
    // Ditangani oleh state domain lokal saat mode mock
  },

  async toggleProductActive() {
    // Ditangani oleh state domain lokal saat mode mock
  },
};

const apiCatalogService: ICatalogService = {
  ...mockCatalogService,

  async fetchProducts() {
    return apiRequest<Product[]>(API_ENDPOINTS.catalog.products);
  },

  async createProduct(productInput, options) {
    return apiRequest<Product>(API_ENDPOINTS.catalog.products, {
      method: 'POST',
      body: { ...productInput, ...options },
    });
  },

  async updateProduct(productId, productInput) {
    return apiRequest<Product>(API_ENDPOINTS.catalog.productById(productId), {
      method: 'PUT',
      body: productInput,
    });
  },

  async updateProductUnitPrices(productId, unitPriceMap) {
    await apiRequest(API_ENDPOINTS.catalog.productPrices(productId), {
      method: 'PATCH',
      body: { unitPriceMap },
    });
  },

  async toggleProductActive(productId) {
    await apiRequest(API_ENDPOINTS.catalog.toggleProductActive(productId), {
      method: 'PATCH',
    });
  },
};

export const catalogService: ICatalogService =
  DATA_SOURCE_MODE === 'api' ? apiCatalogService : mockCatalogService;

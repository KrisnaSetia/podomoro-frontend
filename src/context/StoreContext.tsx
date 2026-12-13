import { useCallback, type ReactNode } from 'react';
import {
  CatalogProvider,
  useCatalog,
} from '@/src/context/CatalogContext';
import {
  InventoryProvider,
  useInventory,
} from '@/src/context/InventoryContext';
import {
  PartnerProvider,
  usePartners,
} from '@/src/context/PartnerContext';
import { SalesProvider, useSales } from '@/src/context/SalesContext';
import {
  SettingsProvider,
  useSettings,
} from '@/src/context/SettingsContext';
import {
  UiFeedbackProvider,
  useUiFeedback,
} from '@/src/context/UiFeedbackContext';
import type { Product } from '@/src/types/pos';

/**
 * Strangler/Facade Provider yang menyusun seluruh domain provider
 * secara berurutan tanpa circular dependency.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  return (
    <UiFeedbackProvider>
      <SettingsProvider>
        <PartnerProvider>
          <CatalogProvider>
            <InventoryProvider>
              <SalesProvider>{children}</SalesProvider>
            </InventoryProvider>
          </CatalogProvider>
        </PartnerProvider>
      </SettingsProvider>
    </UiFeedbackProvider>
  );
}

/**
 * Facade hook kompatibilitas sementara.
 * Komponen baru dan komponen yang sudah dimigrasi disarankan memakai hook domain:
 * useUiFeedback(), useSettings(), usePartners(), useCatalog(), useInventory(), useSales().
 */
export function useStore() {
  const ui = useUiFeedback();
  const settings = useSettings();
  const partners = usePartners();
  const catalog = useCatalog();
  const inventory = useInventory();
  const sales = useSales();

  const addProduct = useCallback(
    (
      productInput: Omit<Product, 'id'>,
      options?: { recordInitialStockAsSaldoAwal?: boolean; actorName?: string }
    ): Product => {
      const created = catalog.addProduct(productInput);
      if (options?.recordInitialStockAsSaldoAwal) {
        inventory.recordInitialStockSaldoAwal(created, options.actorName);
      }
      return created;
    },
    [catalog, inventory]
  );

  return {
    // Catalog
    products: catalog.products,
    categories: catalog.categories,
    addCategory: catalog.addCategory,
    renameCategory: catalog.renameCategory,
    assignProductsToCategory: catalog.assignProductsToCategory,
    deleteCategory: catalog.deleteCategory,
    addProduct,
    updateProduct: catalog.updateProduct,
    updateProductUnitPrices: catalog.updateProductUnitPrices,
    toggleProductActive: catalog.toggleProductActive,
    importMokaProducts: catalog.importMokaProducts,

    // Partners
    customers: partners.customers,
    suppliers: partners.suppliers,
    supplierCompanies: partners.supplierCompanies,
    addCustomer: partners.addCustomer,
    toggleCustomerActive: partners.toggleCustomerActive,
    addSupplier: partners.addSupplier,
    updateSupplier: partners.updateSupplier,
    deleteSupplier: partners.deleteSupplier,
    addSupplierCompany: partners.addSupplierCompany,

    // Inventory
    stockMovements: inventory.stockMovements,
    stockTransfers: inventory.stockTransfers,
    receiveGoods: inventory.receiveGoods,
    submitStockOpname: inventory.submitStockOpname,
    createAndShipTransfer: inventory.createAndShipTransfer,
    receiveTransfer: inventory.receiveTransfer,

    // Sales
    transactions: sales.transactions,
    heldCarts: sales.heldCarts,
    holdCart: sales.holdCart,
    removeHeldCart: sales.removeHeldCart,
    completeSale: sales.completeSale,
    processReturnVoid: sales.processReturnVoid,

    // Settings & Users
    users: settings.users,
    branchSettings: settings.branchSettings,
    maxCustomAmount: settings.maxCustomAmount,
    discountPresets: settings.discountPresets,
    reviewFlags: settings.reviewFlags,
    addUser: settings.addUser,
    toggleUserActive: settings.toggleUserActive,
    findActiveUserByPin: settings.findActiveUserByPin,
    updateBranchPaperSize: settings.updateBranchPaperSize,
    updateBranchDeviceSettings: settings.updateBranchDeviceSettings,
    updateMaxCustomAmount: settings.updateMaxCustomAmount,
    addDiscountPreset: settings.addDiscountPreset,
    toggleDiscountPreset: settings.toggleDiscountPreset,
    deleteDiscountPreset: settings.deleteDiscountPreset,
    addReviewFlag: settings.addReviewFlag,
    resolveReviewFlag: settings.resolveReviewFlag,

    // UI Feedback
    toasts: ui.toasts,
    showToast: ui.showToast,
    dismissToast: ui.dismissToast,
    confirmDialog: ui.confirmDialog,
    openConfirmDialog: ui.openConfirmDialog,
    closeConfirmDialog: ui.closeConfirmDialog,
  };
}

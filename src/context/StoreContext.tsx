import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { DEMO_ACCOUNTS, getBranchById } from '../data/accounts';
import {
  INITIAL_BRANCH_SETTINGS,
  INITIAL_CUSTOMERS,
  INITIAL_DISCOUNT_PRESETS,
  INITIAL_MAX_CUSTOM_AMOUNT,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_SUPPLIER_COMPANIES,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
  INITIAL_TRANSFERS,
  PRODUCT_CATEGORIES,
} from '../data/posData';
import type { BranchId, UserAccount, UserRole } from '../types/auth';
import type {
  AdminReviewFlag,
  BranchSettings,
  CartDiscount,
  CartItem,
  ConfirmDialogConfig,
  Customer,
  DiscountPreset,
  HeldCart,
  MarginWarningItem,
  PaymentMethod,
  Product,
  ProductCategory,
  ReceiptPaperSize,
  StockMovement,
  StockMovementType,
  StockTransfer,
  Supplier,
  SupplierCompany,
  ToastNotification,
  ToastType,
  Transaction,
} from '../types/pos';
import {
  calculateCartTotals,
  calculateMovingAverageCost,
  formatCurrentTimestamp,
  formatRupiah,
  generateReceiptNumber,
  getBaseCostPerStandardUnit,
  getReceiveUnitsForProduct,
  getTodayIsoDate,
  getTotalStockAllBranches,
  roundCostPrecision,
} from '../utils/posHelpers';

interface CheckoutPayload {
  branchId: BranchId;
  cartItems: CartItem[];
  selectedCustomer: Customer | null;
  discount: CartDiscount | null;
  editingTransaction: Transaction | null;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeAmount: number;
  remainingDebt: number;
  referenceNumber?: string;
  pinOwnerName: string;
  loggedInCashierName?: string;
  isOffline?: boolean;
  offlineTempoOverLimit?: boolean;
}

interface ReturnVoidPayload {
  transactionId: string;
  selectedItemIds: string[];
  reason: string;
  cashierName: string;
  loggedInCashierName?: string;
  isResellable: boolean;
}

interface ReceiveStockPayload {
  branchId: BranchId;
  productId: string;
  supplierName: string;
  unitId: string;
  qtyInUnit: number;
  purchasePricePerUnit: number;
  actorName: string;
  note?: string;
}

interface OpnameAdjustment {
  productId: string;
  actualBaseQty: number;
  reason: string;
}

interface CreateTransferPayload {
  fromBranchId: BranchId;
  toBranchId: BranchId;
  productId: string;
  unitId: string;
  qty: number;
  requestedBy: string;
  loggedInActorName?: string;
  note?: string;
}

interface AddUserInput {
  fullName: string;
  username: string;
  password: string;
  role: UserRole;
  branchId: BranchId | null;
  pin: string;
}

interface StoreContextValue {
  products: Product[];
  categories: ProductCategory[];
  customers: Customer[];
  transactions: Transaction[];
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  suppliers: Supplier[];
  supplierCompanies: SupplierCompany[];
  users: UserAccount[];
  branchSettings: Record<BranchId, BranchSettings>;
  maxCustomAmount: number;
  discountPresets: DiscountPreset[];
  heldCarts: HeldCart[];
  reviewFlags: AdminReviewFlag[];
  toasts: ToastNotification[];
  showToast: (
    type: ToastType,
    message: string,
    title?: string,
    durationMs?: number
  ) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmDialogConfig | null;
  openConfirmDialog: (config: ConfirmDialogConfig) => void;
  closeConfirmDialog: () => void;

  // POS & Sales
  completeSale: (payload: CheckoutPayload) => {
    transaction: Transaction;
    bannerLabel?: string;
  };
  processReturnVoid: (payload: ReturnVoidPayload) => {
    isFullVoid: boolean;
    returnedCount: number;
    receiptNumber: string;
    restoredStock: boolean;
  } | null;

  // Held Carts (shared across Switch User / Ganti Pengguna)
  holdCart: (input: Omit<HeldCart, 'id' | 'heldAt'>) => HeldCart;
  removeHeldCart: (heldId: string) => void;

  // Customers & Debt
  addCustomer: (
    input: Omit<
      Customer,
      'id' | 'frequentProductIds' | 'segment' | 'initialMonthlySpend' | 'creditLimit'
    > & { creditLimit?: number }
  ) => Customer;
  getCustomerActiveDebt: (customerId: string) => number;
  getCustomerRemainingCreditLimit: (customer: Customer) => number;
  recordDebtInstallment: (payload: {
    transactionId: string;
    amount: number;
    method: 'Tunai' | 'Transfer / QRIS';
    note?: string;
  }) => void;

  toggleCustomerActive: (customerId: string) => void;

  // Categories (Dynamic FR-STK Category Management)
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

  // Products & Stock
  addProduct: (
    product: Omit<Product, 'id'>,
    options?: { recordInitialStockAsSaldoAwal?: boolean; actorName?: string }
  ) => Product;
  updateProduct: (productId: string, product: Omit<Product, 'id'>) => void;
  updateProductUnitPrices: (
    productId: string,
    unitPriceMap: Record<string, number>
  ) => void;
  toggleProductActive: (productId: string) => void;
  importMokaProducts: (
    newProducts: Omit<Product, 'id'>[],
    newSuppliers: Omit<Supplier, 'id'>[]
  ) => { addedProducts: number; addedSuppliers: number };
  receiveGoods: (payload: ReceiveStockPayload) => {
    nextBaseCost: number;
    activatedPendingCost: boolean;
    marginWarnings: MarginWarningItem[];
    productId: string;
  } | null;
  submitStockOpname: (
    branchId: BranchId,
    adjustments: OpnameAdjustment[],
    actorName: string,
    movementType?: Extract<StockMovementType, 'opname' | 'saldo_awal'>
  ) => number;
  createAndShipTransfer: (
    payload: CreateTransferPayload
  ) => { ok: boolean; error?: string; transfer?: StockTransfer };
  receiveTransfer: (
    transferId: string,
    actorName: string,
    receivedQtyInUnit?: number,
    loggedInActorName?: string
  ) => { ok: boolean; shortageQty?: number; error?: string };
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier;
  updateSupplier: (supplierId: string, updated: Omit<Supplier, 'id'>) => void;
  deleteSupplier: (supplierId: string) => void;
  addSupplierCompany: (name: string) => {
    ok: boolean;
    company?: SupplierCompany;
    error?: string;
  };

  // Settings, Users & PINs (Menu ke-8)
  addUser: (input: AddUserInput) => { ok: boolean; error?: string; user?: UserAccount };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  findActiveUserByPin: (
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null
  ) => UserAccount | null;
  updateBranchPaperSize: (branchId: BranchId, paperSize: ReceiptPaperSize) => void;
  updateBranchDeviceSettings: (
    branchId: BranchId,
    patch: Partial<BranchSettings>
  ) => void;
  updateMaxCustomAmount: (amount: number) => void;
  addDiscountPreset: (preset: Omit<DiscountPreset, 'id' | 'isActive'>) => void;
  toggleDiscountPreset: (presetId: string) => void;
  deleteDiscountPreset: (presetId: string) => void;

  // Admin Review Flags (Offline Warnings)
  addReviewFlag: (flag: Omit<AdminReviewFlag, 'id' | 'createdAt' | 'resolved'>) => void;
  resolveReviewFlag: (flagId: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<ProductCategory[]>(
    PRODUCT_CATEGORIES
  );
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [transactions, setTransactions] =
    useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    INITIAL_STOCK_MOVEMENTS
  );
  const [stockTransfers, setStockTransfers] =
    useState<StockTransfer[]>(INITIAL_TRANSFERS);
  const [suppliers, setSuppliers] = useState<Supplier[]>(INITIAL_SUPPLIERS);
  const [supplierCompanies, setSupplierCompanies] = useState<SupplierCompany[]>(
    INITIAL_SUPPLIER_COMPANIES
  );

  // Menu ke-8 & Centralized Operational States
  const [users, setUsers] = useState<UserAccount[]>(DEMO_ACCOUNTS);
  const [branchSettings, setBranchSettings] = useState<
    Record<BranchId, BranchSettings>
  >(INITIAL_BRANCH_SETTINGS);
  const [maxCustomAmount, setMaxCustomAmount] = useState<number>(
    INITIAL_MAX_CUSTOM_AMOUNT
  );
  const [discountPresets, setDiscountPresets] = useState<DiscountPreset[]>(
    INITIAL_DISCOUNT_PRESETS
  );
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [reviewFlags, setReviewFlags] = useState<AdminReviewFlag[]>([
    {
      id: 'rev-trf-init-004',
      createdAt: '19 Nov 2026, 16:40',
      branchId: 'C2',
      category: 'transfer_shortage',
      title: 'Selisih Terima Transfer TRF-20261119-04 (Kopi Kapal Api Special Mix)',
      detail:
        'C3 mengirim 4 RENCENG (10 PCS), namun C2 menerima 3 RENCENG (10 PCS) (selisih kurang 1 RENCENG (10 PCS)).',
      actorName: 'Siti Rahmawati',
      reference: 'TRF-20261119-04',
      resolved: false,
    },
  ]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogConfig | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      type: ToastType,
      message: string,
      title?: string,
      durationMs?: number
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const nextToast: ToastNotification = {
        id,
        type,
        title,
        message,
        durationMs: type === 'error' ? durationMs : durationMs ?? 3000,
      };

      setToasts((prev) => {
        if (type === 'error') {
          const nonErrorToasts = prev.filter((t) => t.type !== 'error');
          return [...nonErrorToasts, nextToast];
        }
        const errorToasts = prev.filter((t) => t.type === 'error');
        const bannerToasts = prev
          .filter((t) => t.type !== 'error')
          .slice(0, 2);
        return [nextToast, ...bannerToasts, ...errorToasts];
      });
    },
    []
  );

  const openConfirmDialog = useCallback((config: ConfirmDialogConfig) => {
    setConfirmDialog(config);
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const addReviewFlag = (
    flag: Omit<AdminReviewFlag, 'id' | 'createdAt' | 'resolved'>
  ) => {
    const created: AdminReviewFlag = {
      ...flag,
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: formatCurrentTimestamp(),
      resolved: false,
    };
    setReviewFlags((prev) => [created, ...prev]);
  };

  const resolveReviewFlag = (flagId: string) => {
    setReviewFlags((prev) =>
      prev.map((f) => (f.id === flagId ? { ...f, resolved: !f.resolved } : f))
    );
  };

  const holdCart = (input: Omit<HeldCart, 'id' | 'heldAt'>): HeldCart => {
    const created: HeldCart = {
      ...input,
      id: `hold-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      heldAt: formatCurrentTimestamp(),
    };
    setHeldCarts((prev) => [created, ...prev]);
    return created;
  };

  const removeHeldCart = (heldId: string) => {
    setHeldCarts((prev) => prev.filter((h) => h.id !== heldId));
  };

  const getCustomerActiveDebt = (customerId: string): number => {
    return transactions
      .filter((t) => t.status !== 'void' && t.customer?.id === customerId)
      .reduce((sum, t) => sum + t.remainingDebt, 0);
  };

  const getCustomerRemainingCreditLimit = (customer: Customer): number => {
    const activeDebt = getCustomerActiveDebt(customer.id);
    return Math.max(0, customer.creditLimit - activeDebt);
  };

  const completeSale = (payload: CheckoutPayload) => {
    const {
      branchId,
      cartItems,
      selectedCustomer,
      discount,
      editingTransaction,
      paymentMethod,
      amountPaid,
      changeAmount,
      remainingDebt,
      referenceNumber,
      pinOwnerName,
      isOffline,
      offlineTempoOverLimit,
    } = payload;

    const totals = calculateCartTotals(cartItems, discount);
    const amountDue = editingTransaction
      ? Math.max(0, totals.total - editingTransaction.total)
      : totals.total;
    const timestamp = formatCurrentTimestamp();
    const receiptNo = editingTransaction
      ? editingTransaction.receiptNumber
      : generateReceiptNumber(transactions.length + 1);

    // 1. Deduct stock ONLY for newly added non-custom items in the active branch (FR-POS-11)
    const itemsToDeduct = cartItems.filter(
      (item) => !item.locked && !item.isCustom && item.productId !== null
    );

    const generatedMovements: StockMovement[] = [];
    const newFlags: AdminReviewFlag[] = [];

    if (itemsToDeduct.length > 0) {
      setProducts((prevProducts) =>
        prevProducts.map((prod) => {
          const deductItems = itemsToDeduct.filter(
            (item) => item.productId === prod.id
          );
          const totalDeduct = deductItems.reduce(
            (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
            0
          );
          if (totalDeduct <= 0) return prod;

          const currentStock = prod.stockByBranch[branchId] ?? 0;
          const nextStock = Math.max(0, currentStock - totalDeduct);

          if (isOffline && totalDeduct > currentStock) {
            newFlags.push({
              id: `rev-stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              createdAt: timestamp,
              branchId,
              category: 'offline_stock_shortage',
              title: `Transaksi Offline Melebihi Stok (${prod.name})`,
              detail: `Nota ${receiptNo} menjual ${totalDeduct.toLocaleString('id-ID')} satuan dasar saat stok cabang ${currentStock.toLocaleString('id-ID')}.`,
              actorName: pinOwnerName,
              reference: receiptNo,
              resolved: false,
            });
          }

          generatedMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: timestamp,
            branchId,
            productId: prod.id,
            productName: prod.name,
            type: 'penjualan',
            deltaBase: -totalDeduct,
            balanceAfterBase: nextStock,
            reference: receiptNo,
            actorName: pinOwnerName,
            note: editingTransaction
              ? `Tambahan Revisi Nota (${deductItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`
              : `Penjualan (${deductItems.map((d) => `${d.qty} ${d.unitLabel}`).join(', ')})`,
          });

          return {
            ...prod,
            soldCount: (prod.soldCount ?? 0) + deductItems.length,
            stockByBranch: {
              ...prod.stockByBranch,
              [branchId]: nextStock,
            },
          };
        })
      );

      setStockMovements((prev) => [...generatedMovements, ...prev]);
    }

    // Record offline flags for custom items over limit or offline tempo over limit
    const overLimitCustoms = cartItems.filter(
      (i) => !i.locked && i.offlineCustomOverLimit
    );
    for (const item of overLimitCustoms) {
      newFlags.push({
        id: `rev-cst-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: timestamp,
        branchId,
        category: 'offline_custom_limit',
        title: `Custom Amount Offline > Batas (${formatRupiah(item.unitPrice)})`,
        detail: `Nota ${receiptNo} — "${item.name}" melebihi batas maksimal ${formatRupiah(maxCustomAmount)}.`,
        actorName: pinOwnerName,
        reference: receiptNo,
        resolved: false,
      });
    }

    if (offlineTempoOverLimit && selectedCustomer) {
      newFlags.push({
        id: `rev-tmp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: timestamp,
        branchId,
        category: 'offline_tempo_limit',
        title: `Tempo Offline Melebihi Limit (${selectedCustomer.name})`,
        detail: `Nota ${receiptNo} mencatat piutang ${formatRupiah(remainingDebt)} saat mode Offline melampaui sisa limit pelanggan.`,
        actorName: pinOwnerName,
        reference: receiptNo,
        resolved: false,
      });
    }

    if (newFlags.length > 0) {
      setReviewFlags((prev) => [...newFlags, ...prev]);
    }

    if (editingTransaction) {
      const nextRevision = editingTransaction.revisionCount + 1;
      const netPreviouslyPaid = Math.max(
        0,
        editingTransaction.total - editingTransaction.remainingDebt
      );
      const netAdditionalPaid = Math.max(0, amountPaid - changeAmount);
      const nextRemainingDebt = editingTransaction.remainingDebt + remainingDebt;

      const updatedTrx: Transaction = {
        ...editingTransaction,
        branchName: getBranchById(editingTransaction.branchId).name,
        createdAt: timestamp,
        cashierName: pinOwnerName,
        loggedInCashierName: payload.loggedInCashierName ?? pinOwnerName,
        customer: selectedCustomer,
        items: cartItems.map((item) => ({ ...item, locked: false })),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        discountLabel: discount?.label,
        totalSavings: totals.totalSavings,
        total: totals.total,
        paymentMethod,
        amountPaid: netPreviouslyPaid + netAdditionalPaid,
        changeAmount,
        remainingDebt: nextRemainingDebt,
        referenceNumber: referenceNumber ?? editingTransaction.referenceNumber,
        revisionCount: nextRevision,
        revisionPreviousTotal: editingTransaction.total,
        revisionAdditionalDue: amountDue,
        revisionAdditionalPaid: amountPaid,
        status: nextRemainingDebt > 0 ? 'tempo' : 'lunas',
      };

      setTransactions((prev) =>
        prev.map((t) => (t.id === updatedTrx.id ? updatedTrx : t))
      );

      return {
        transaction: updatedTrx,
        bannerLabel: `REVISI KE-${nextRevision}`,
      };
    }

    const newTrx: Transaction = {
      id: `trx-${Date.now()}`,
      receiptNumber: receiptNo,
      branchId,
      branchName: getBranchById(branchId).name,
      createdAt: timestamp,
      dateIso: getTodayIsoDate(),
      dateBucket: 'today',
      cashierName: pinOwnerName,
      loggedInCashierName: payload.loggedInCashierName ?? pinOwnerName,
      customer: selectedCustomer,
      items: cartItems.map((item) => ({ ...item, locked: false })),
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      discountLabel: discount?.label,
      totalSavings: totals.totalSavings,
      total: totals.total,
      paymentMethod,
      amountPaid,
      changeAmount,
      remainingDebt,
      referenceNumber,
      revisionCount: 1,
      status: remainingDebt > 0 ? 'tempo' : 'lunas',
    };

    setTransactions((prev) => [newTrx, ...prev]);
    return { transaction: newTrx };
  };

  const processReturnVoid = (payload: ReturnVoidPayload) => {
    const targetTrx = transactions.find((t) => t.id === payload.transactionId);
    if (!targetTrx) return null;

    const activeItemsBefore = targetTrx.items.filter((item) => !item.returnedQty);
    const returnedItems = activeItemsBefore.filter((item) =>
      payload.selectedItemIds.includes(item.id)
    );
    if (returnedItems.length === 0) return null;

    const timestamp = formatCurrentTimestamp();
    const restoreMovements: StockMovement[] = [];

    // Restore stock ONLY if resellable (kondisi layak jual)
    if (payload.isResellable) {
      setProducts((prevProducts) =>
        prevProducts.map((prod) => {
          const restoreBase = returnedItems
            .filter((item) => item.productId === prod.id && !item.isCustom)
            .reduce(
              (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
              0
            );
          if (restoreBase <= 0) return prod;

          const nextStock =
            (prod.stockByBranch[targetTrx.branchId] ?? 0) + restoreBase;
          restoreMovements.push({
            id: `mov-ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            createdAt: timestamp,
            branchId: targetTrx.branchId,
            productId: prod.id,
            productName: prod.name,
            type: 'retur',
            deltaBase: restoreBase,
            balanceAfterBase: nextStock,
            reference: targetTrx.receiptNumber,
            actorName: payload.cashierName,
            note: `Retur layak jual: ${payload.reason}`,
          });

          return {
            ...prod,
            stockByBranch: {
              ...prod.stockByBranch,
              [targetTrx.branchId]: nextStock,
            },
          };
        })
      );

      if (restoreMovements.length > 0) {
        setStockMovements((prev) => [...restoreMovements, ...prev]);
      }
    }

    const activeSubtotalBefore = activeItemsBefore.reduce(
      (sum, item) => sum + Math.round(item.qty * item.unitPrice),
      0
    );
    const returnedRawSubtotal = returnedItems.reduce(
      (sum, item) => sum + Math.round(item.qty * item.unitPrice),
      0
    );

    const updatedItems = targetTrx.items.map((item) =>
      payload.selectedItemIds.includes(item.id)
        ? { ...item, returnedQty: item.qty }
        : item
    );

    const allReturned = updatedItems.every((item) => Boolean(item.returnedQty));

    // Proportional discount adjustment so subtotal, total, customer total_spent,
    // remainingDebt, and Dashboard Net Profit stay 100% synchronized
    const proportionalDiscountReturned = allReturned
      ? targetTrx.discountAmount
      : activeSubtotalBefore > 0
      ? Math.round(
          (returnedRawSubtotal / activeSubtotalBefore) * targetTrx.discountAmount
        )
      : 0;

    const netRefundAmount = allReturned
      ? targetTrx.total
      : Math.max(0, returnedRawSubtotal - proportionalDiscountReturned);

    const nextSubtotal = allReturned
      ? 0
      : Math.max(0, targetTrx.subtotal - returnedRawSubtotal);
    const nextDiscountAmount = allReturned
      ? 0
      : Math.max(0, targetTrx.discountAmount - proportionalDiscountReturned);
    const nextTotal = allReturned
      ? 0
      : Math.max(0, nextSubtotal - nextDiscountAmount);

    const debtReducedAmount = allReturned
      ? targetTrx.remainingDebt
      : Math.min(targetTrx.remainingDebt, netRefundAmount);
    const nextRemainingDebt = Math.max(
      0,
      targetTrx.remainingDebt - debtReducedAmount
    );

    const returnRecord = {
      id: `ret-${Date.now()}`,
      createdAt: timestamp,
      reason: payload.reason,
      cashierName: payload.cashierName,
      loggedInCashierName: payload.loggedInCashierName ?? payload.cashierName,
      itemNames: returnedItems.map((i) => i.name),
      refundAmount: netRefundAmount,
      isFullVoid: allReturned,
      isResellable: payload.isResellable,
      debtReducedAmount,
    };

    setTransactions((prev) =>
      prev.map((trx) => {
        if (trx.id !== targetTrx.id) return trx;
        return {
          ...trx,
          items: updatedItems,
          subtotal: nextSubtotal,
          discountAmount: nextDiscountAmount,
          total: nextTotal,
          remainingDebt: nextRemainingDebt,
          status: allReturned ? 'void' : 'retur_sebagian',
          returns: [returnRecord, ...(trx.returns ?? [])],
        };
      })
    );

    return {
      isFullVoid: allReturned,
      returnedCount: returnedItems.length,
      receiptNumber: targetTrx.receiptNumber,
      restoredStock: payload.isResellable,
    };
  };

  const addCustomer = (
    input: Omit<
      Customer,
      'id' | 'frequentProductIds' | 'segment' | 'initialMonthlySpend' | 'creditLimit'
    > & { creditLimit?: number }
  ): Customer => {
    const defaultLimit =
      input.type === 'Grosir'
        ? 2500000
        : input.type === 'Langganan'
        ? 1500000
        : 500000;
    const created: Customer = {
      name: input.name,
      phone: input.phone,
      type: input.type,
      originBranchId: input.originBranchId,
      id: `cust-${Date.now()}`,
      segment: input.type === 'Grosir' ? 'Langganan' : 'Reguler',
      creditLimit: input.creditLimit ?? defaultLimit,
      initialMonthlySpend: 0,
      frequentProductIds: [],
      isActive: true,
    };
    setCustomers((prev) => [created, ...prev]);
    return created;
  };

  const toggleCustomerActive = (customerId: string) => {
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId ? { ...c, isActive: c.isActive === false } : c
      )
    );
  };

  const addProduct = (
    productInput: Omit<Product, 'id'>,
    options?: { recordInitialStockAsSaldoAwal?: boolean; actorName?: string }
  ): Product => {
    const hasCost =
      productInput.costStatus !== 'pending' &&
      (productInput.units.some((u) => u.costPrice > 0) ||
        (productInput.parentUnitConfig?.totalReferenceCost ?? 0) > 0);
    const created: Product = {
      ...productInput,
      costStatus: productInput.costStatus ?? (hasCost ? 'set' : 'pending'),
      isActive: productInput.isActive ?? true,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setProducts((prev) => [created, ...prev]);

    if (options?.recordInitialStockAsSaldoAwal) {
      const timestamp = formatCurrentTimestamp();
      const actorName = options.actorName ?? 'Admin Pusat';
      const initMovements: StockMovement[] = [];
      (['C1', 'C2', 'C3'] as BranchId[]).forEach((branchId) => {
        const qty = created.stockByBranch[branchId] ?? 0;
        if (qty > 0) {
          initMovements.push({
            id: `mov-init-${Date.now()}-${branchId}`,
            createdAt: timestamp,
            branchId,
            productId: created.id,
            productName: created.name,
            type: 'saldo_awal',
            deltaBase: qty,
            balanceAfterBase: qty,
            reference: `INIT-${Date.now().toString().slice(-4)}`,
            actorName,
            note: 'Saldo awal gudang saat pendaftaran barang',
          });
        }
      });
      if (initMovements.length > 0) {
        setStockMovements((prev) => [...initMovements, ...prev]);
      }
    }

    return created;
  };

  const updateProduct = (productId: string, productInput: Omit<Product, 'id'>) => {
    setProducts((prev) =>
      prev.map((prod) =>
        prod.id === productId
          ? {
              ...productInput,
              isActive: prod.isActive ?? true,
              id: productId,
            }
          : prod
      )
    );
  };

  const updateProductUnitPrices = (
    productId: string,
    unitPriceMap: Record<string, number>
  ) => {
    setProducts((prev) =>
      prev.map((prod) => {
        if (prod.id !== productId) return prod;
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
  };

  const toggleProductActive = (productId: string) => {
    setProducts((prev) =>
      prev.map((prod) =>
        prod.id === productId
          ? { ...prod, isActive: prod.isActive === false }
          : prod
      )
    );
  };

  // --- Dynamic Category Management ---
  const addCategory = (rawName: string) => {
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
  };

  const renameCategory = (oldName: ProductCategory, rawNewName: string) => {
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
    setSuppliers((prev) =>
      prev.map((sup) => ({
        ...sup,
        categories: sup.categories.map((c) => (c === oldName ? cleaned : c)),
      }))
    );

    return { ok: true, category: cleaned };
  };

  const assignProductsToCategory = (
    categoryName: ProductCategory,
    productIds: string[]
  ): number => {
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
  };

  const deleteCategory = (categoryName: ProductCategory) => {
    const itemCount = products.filter((p) => p.category === categoryName).length;
    if (itemCount > 0) {
      return {
        ok: false,
        error: `Kategori "${categoryName}" masih berisi ${itemCount} barang. Pindahkan semua barang sebelum menghapus kategori.`,
      };
    }
    setCategories((prev) => prev.filter((c) => c !== categoryName));
    setSuppliers((prev) =>
      prev.map((sup) => ({
        ...sup,
        categories: sup.categories.filter((c) => c !== categoryName),
      }))
    );
    return { ok: true };
  };

  const importMokaProducts = (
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
      setSuppliers((prev) => [...createdSuppliers, ...prev]);
    }

    const createdProducts: Product[] = newProducts.map((prod, idx) => ({
      ...prod,
      id: `prod-moka-${Date.now()}-${idx}`,
      supplierId:
        supplierIdByName[prod.supplierId.toLowerCase()] ??
        createdSuppliers[0]?.id ??
        suppliers[0]?.id ??
        'sup-indofood',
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
  };

  const receiveGoods = (payload: ReceiveStockPayload) => {
    const targetProduct = products.find((p) => p.id === payload.productId);
    if (!targetProduct) return null;
    const receiveUnits = getReceiveUnitsForProduct(targetProduct);
    const unit =
      receiveUnits.find((u) => u.id === payload.unitId) ?? receiveUnits[0];
    if (!unit || unit.conversion <= 0) return null;

    const incomingBaseQty = roundCostPrecision(
      payload.qtyInUnit * unit.conversion,
      4
    );
    if (incomingBaseQty <= 0) return null;

    const incomingUnitCostBase = roundCostPrecision(
      payload.purchasePricePerUnit / unit.conversion,
      4
    );

    const totalCurrentBaseAllBranches = getTotalStockAllBranches(targetProduct);
    const wasPending = targetProduct.costStatus === 'pending';
    const currentBaseCost = getBaseCostPerStandardUnit(targetProduct);

    const nextBaseCost =
      wasPending || totalCurrentBaseAllBranches <= 0 || currentBaseCost <= 0
        ? incomingUnitCostBase
        : calculateMovingAverageCost(
            totalCurrentBaseAllBranches,
            currentBaseCost,
            incomingBaseQty,
            incomingUnitCostBase
          );

    const nextBranchStock = roundCostPrecision(
      (targetProduct.stockByBranch[payload.branchId] ?? 0) + incomingBaseQty,
      4
    );

    const marginWarnings: MarginWarningItem[] = [];
    const updatedUnits = targetProduct.units.map((u) => {
      const newCostPrice = roundCostPrecision(nextBaseCost * u.conversion, 4);
      if (u.price > 0) {
        const marginPercent = ((u.price - newCostPrice) / u.price) * 100;
        if (u.price <= newCostPrice || marginPercent < 5) {
          marginWarnings.push({
            unitId: u.id,
            unitLabel: u.label,
            currentSellPrice: u.price,
            newCostPrice,
            marginPercent: roundCostPrecision(marginPercent, 1),
            isLoss: u.price <= newCostPrice,
          });
        }
      }
      return {
        ...u,
        costPrice: newCostPrice,
      };
    });

    setProducts((prev) =>
      prev.map((prod) => {
        if (prod.id !== targetProduct.id) return prod;
        const nextParentConfig = prod.parentUnitConfig
          ? {
              ...prod.parentUnitConfig,
              totalReferenceCost: roundCostPrecision(
                nextBaseCost *
                  prod.parentUnitConfig.referenceParentQty *
                  prod.parentUnitConfig.conversionToBase,
                4
              ),
            }
          : undefined;
        return {
          ...prod,
          costStatus: 'set',
          parentUnitConfig: nextParentConfig,
          units: updatedUnits,
          stockByBranch: {
            ...prod.stockByBranch,
            [payload.branchId]: nextBranchStock,
          },
        };
      })
    );

    const movement: StockMovement = {
      id: `mov-in-${Date.now()}`,
      createdAt: formatCurrentTimestamp(),
      branchId: payload.branchId,
      productId: targetProduct.id,
      productName: targetProduct.name,
      type: 'penerimaan',
      deltaBase: incomingBaseQty,
      balanceAfterBase: nextBranchStock,
      reference: `RCV-${Date.now().toString().slice(-5)}`,
      actorName: payload.actorName,
      note:
        payload.note ||
        `Terima ${payload.qtyInUnit} ${unit.label} dari ${payload.supplierName} (HPP baru ${nextBaseCost.toLocaleString('id-ID')})`,
    };

    setStockMovements((prev) => [movement, ...prev]);

    return {
      nextBaseCost,
      activatedPendingCost: wasPending,
      marginWarnings,
      productId: targetProduct.id,
    };
  };

  const submitStockOpname = (
    branchId: BranchId,
    adjustments: OpnameAdjustment[],
    actorName: string,
    movementType: Extract<StockMovementType, 'opname' | 'saldo_awal'> = 'opname'
  ): number => {
    const timestamp = formatCurrentTimestamp();
    const movements: StockMovement[] = [];
    let changedCount = 0;

    setProducts((prev) =>
      prev.map((prod) => {
        const adj = adjustments.find((a) => a.productId === prod.id);
        if (!adj) return prod;

        const currentBase = prod.stockByBranch[branchId] ?? 0;
        const nextBase = Math.max(0, roundCostPrecision(adj.actualBaseQty, 4));
        const delta = roundCostPrecision(nextBase - currentBase, 4);
        if (delta === 0) return prod;

        changedCount += 1;
        const refPrefix = movementType === 'saldo_awal' ? 'SALDO' : 'OPN';
        movements.push({
          id: `mov-opn-${Date.now()}-${prod.id}`,
          createdAt: timestamp,
          branchId,
          productId: prod.id,
          productName: prod.name,
          type: movementType,
          deltaBase: delta,
          balanceAfterBase: nextBase,
          reference: `${refPrefix}-${branchId}-${Date.now().toString().slice(-4)}`,
          actorName,
          note: adj.reason,
        });

        return {
          ...prod,
          stockByBranch: {
            ...prod.stockByBranch,
            [branchId]: nextBase,
          },
        };
      })
    );

    if (movements.length > 0) {
      setStockMovements((prev) => [...movements, ...prev]);
    }
    return changedCount;
  };

  const createAndShipTransfer = (payload: CreateTransferPayload) => {
    if (payload.fromBranchId === payload.toBranchId) {
      return { ok: false, error: 'Cabang asal dan cabang tujuan harus berbeda.' };
    }
    const prod = products.find((p) => p.id === payload.productId);
    if (!prod) return { ok: false, error: 'Produk tidak ditemukan.' };
    const unit = prod.units.find((u) => u.id === payload.unitId) ?? prod.units[0];
    const totalBase = Math.round(payload.qty * unit.conversion);
    if (totalBase <= 0) {
      return { ok: false, error: 'Jumlah transfer wajib lebih dari 0.' };
    }

    const sourceStock = prod.stockByBranch[payload.fromBranchId] ?? 0;
    if (sourceStock < totalBase) {
      return {
        ok: false,
        error: `Stok ${prod.name} di ${getBranchById(payload.fromBranchId).name} tidak mencukupi untuk dikirim.`,
      };
    }

    const timestamp = formatCurrentTimestamp();
    const transferCode = `TRF-${new Date().getFullYear()}1120-${String(
      stockTransfers.length + 1
    ).padStart(2, '0')}`;

    const transfer: StockTransfer = {
      id: `trf-${Date.now()}`,
      transferCode,
      createdAt: timestamp,
      fromBranchId: payload.fromBranchId,
      fromBranchName: getBranchById(payload.fromBranchId).name,
      toBranchId: payload.toBranchId,
      toBranchName: getBranchById(payload.toBranchId).name,
      productId: prod.id,
      productName: prod.name,
      unitId: unit.id,
      unitLabel: unit.label,
      unitConversion: unit.conversion,
      qty: payload.qty,
      totalBaseUnits: totalBase,
      status: 'IN_TRANSIT',
      requestedBy: payload.requestedBy,
      loggedInSenderName: payload.loggedInActorName ?? payload.requestedBy,
      note: payload.note,
    };

    const nextSourceStock = sourceStock - totalBase;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === prod.id
          ? {
              ...p,
              stockByBranch: {
                ...p.stockByBranch,
                [payload.fromBranchId]: nextSourceStock,
              },
            }
          : p
      )
    );

    setStockTransfers((prev) => [transfer, ...prev]);

    setStockMovements((prev) => [
      {
        id: `mov-trf-out-${Date.now()}`,
        createdAt: timestamp,
        branchId: payload.fromBranchId,
        productId: prod.id,
        productName: prod.name,
        type: 'transfer_keluar',
        deltaBase: -totalBase,
        balanceAfterBase: nextSourceStock,
        reference: transferCode,
        actorName: payload.requestedBy,
        note: `Kirim POS ${payload.qty} ${unit.label} ke ${payload.toBranchId}`,
      },
      ...prev,
    ]);

    return { ok: true, transfer };
  };

  const receiveTransfer = (
    transferId: string,
    actorName: string,
    receivedQtyInUnit?: number,
    loggedInActorName?: string
  ) => {
    const trf = stockTransfers.find((t) => t.id === transferId);
    if (!trf || trf.status !== 'IN_TRANSIT') {
      return { ok: false, error: 'Kiriman tidak valid atau sudah diterima.' };
    }

    const prod = products.find((p) => p.id === trf.productId);
    if (!prod) return { ok: false, error: 'Produk tidak ditemukan.' };

    const effectiveQty =
      receivedQtyInUnit !== undefined ? receivedQtyInUnit : trf.qty;
    if (Number.isNaN(effectiveQty) || effectiveQty < 0) {
      return { ok: false, error: 'Jumlah diterima tidak valid.' };
    }
    if (effectiveQty > trf.qty) {
      return {
        ok: false,
        error: `Jumlah diterima tidak boleh melebihi jumlah kirim (${trf.qty} ${trf.unitLabel}).`,
      };
    }

    const perUnitBase =
      trf.unitConversion ??
      (trf.qty > 0 ? trf.totalBaseUnits / trf.qty : 1);
    const receivedBase = Math.round(effectiveQty * perUnitBase);
    const shortageQty = Number((trf.qty - effectiveQty).toFixed(2));
    const timestamp = formatCurrentTimestamp();

    const destStock = prod.stockByBranch[trf.toBranchId] ?? 0;
    const nextDestStock = destStock + receivedBase;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === prod.id
          ? {
              ...p,
              stockByBranch: {
                ...p.stockByBranch,
                [trf.toBranchId]: nextDestStock,
              },
            }
          : p
      )
    );

    setStockTransfers((prev) =>
      prev.map((t) =>
        t.id === transferId
          ? {
              ...t,
              status: 'RECEIVED',
              receivedQty: effectiveQty,
              receivedBaseUnits: receivedBase,
              receivedBy: actorName,
              loggedInReceiverName: loggedInActorName ?? actorName,
              receivedAt: timestamp,
            }
          : t
      )
    );

    setStockMovements((prev) => [
      {
        id: `mov-trf-in-${Date.now()}`,
        createdAt: timestamp,
        branchId: trf.toBranchId,
        productId: prod.id,
        productName: prod.name,
        type: 'transfer_masuk',
        deltaBase: receivedBase,
        balanceAfterBase: nextDestStock,
        reference: trf.transferCode,
        actorName,
        note:
          shortageQty > 0
            ? `Terima ${effectiveQty}/${trf.qty} ${trf.unitLabel} dari ${trf.fromBranchId} (selisih kurang ${shortageQty})`
            : `Terima ${effectiveQty} ${trf.unitLabel} dari ${trf.fromBranchId}`,
      },
      ...prev,
    ]);

    if (shortageQty > 0) {
      addReviewFlag({
        branchId: trf.toBranchId,
        category: 'transfer_shortage',
        title: `Selisih Terima Transfer ${trf.transferCode} (${trf.productName})`,
        detail: `${getBranchById(trf.fromBranchId).shortCode} mengirim ${trf.qty} ${trf.unitLabel}, namun ${getBranchById(trf.toBranchId).shortCode} menerima ${effectiveQty} ${trf.unitLabel} (selisih kurang ${shortageQty} ${trf.unitLabel}).`,
        actorName,
        reference: trf.transferCode,
      });
    }

    return { ok: true, shortageQty };
  };

  const addSupplierCompany = useCallback(
    (name: string): { ok: boolean; company?: SupplierCompany; error?: string } => {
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

  const addSupplier = (supplierInput: Omit<Supplier, 'id'>): Supplier => {
    const created: Supplier = {
      ...supplierInput,
      id: `sup-${Date.now()}`,
    };
    setSuppliers((prev) => [created, ...prev]);
    return created;
  };

  const updateSupplier = (
    supplierId: string,
    updated: Omit<Supplier, 'id'>
  ) => {
    setSuppliers((prev) =>
      prev.map((sup) => (sup.id === supplierId ? { ...updated, id: supplierId } : sup))
    );
  };

  const deleteSupplier = (supplierId: string) => {
    setSuppliers((prev) => prev.filter((sup) => sup.id !== supplierId));
  };

  const recordDebtInstallment = (payload: {
    transactionId: string;
    amount: number;
    method: 'Tunai' | 'Transfer / QRIS';
    note?: string;
  }) => {
    setTransactions((prev) =>
      prev.map((trx) => {
        if (trx.id !== payload.transactionId) return trx;
        const paidNow = Math.min(trx.remainingDebt, Math.max(0, payload.amount));
        if (paidNow <= 0) return trx;

        const nextRemaining = Math.max(0, trx.remainingDebt - paidNow);
        const record = {
          id: `debt-${Date.now()}`,
          createdAt: formatCurrentTimestamp(),
          amount: paidNow,
          method: payload.method,
          note: payload.note,
        };

        return {
          ...trx,
          amountPaid: trx.amountPaid + paidNow,
          remainingDebt: nextRemaining,
          status: nextRemaining === 0 ? 'lunas' : 'tempo',
          debtPayments: [record, ...(trx.debtPayments ?? [])],
        };
      })
    );
  };

  // --- Menu ke-8: Users & PIN Management ---
  const addUser = (input: AddUserInput) => {
    const cleanFullName = input.fullName.trim();
    const cleanUsername = input.username.trim().toLowerCase();
    const cleanPin = input.pin.replace(/\D/g, '');
    const assignedBranch: BranchId | null =
      input.role === 'admin' ? null : input.branchId ?? 'C1';

    if (!cleanFullName || !cleanUsername) {
      return { ok: false, error: 'Nama lengkap dan username wajib diisi.' };
    }
    if (input.password.length < 4) {
      return { ok: false, error: 'Password minimal 4 karakter.' };
    }
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      return { ok: false, error: 'PIN harus terdiri dari 4 sampai 6 digit angka.' };
    }
    if (users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      return { ok: false, error: `Username "${cleanUsername}" sudah digunakan.` };
    }

    // Validate PIN uniqueness per branch (Admin PINs apply across all branches)
    const pinCollision = users.find((u) => {
      if (u.pin !== cleanPin) return false;
      if (input.role === 'admin' || u.role === 'admin') return true;
      return u.branchId === assignedBranch;
    });

    if (pinCollision) {
      const scopeLabel = assignedBranch
        ? getBranchById(assignedBranch).name
        : 'semua cabang';
      return {
        ok: false,
        error: `PIN ${cleanPin} sudah digunakan oleh ${pinCollision.fullName} di ${scopeLabel}. Gunakan PIN lain.`,
      };
    }

    const firstName = cleanFullName.split(/\s+/)[0] || cleanFullName;
    const demoLabel =
      input.role === 'admin'
        ? 'Admin Pusat'
        : `Kasir ${assignedBranch === 'C1' ? 'Cabang 1' : assignedBranch === 'C2' ? 'Cabang 2' : 'Cabang 3'}`;

    const created: UserAccount = {
      id: `usr-${Date.now()}`,
      username: cleanUsername,
      password: input.password,
      name: firstName,
      fullName: cleanFullName,
      role: input.role,
      branchId: assignedBranch,
      pin: cleanPin,
      demoLabel,
      isActive: true,
    };

    setUsers((prev) => [...prev, created]);
    return { ok: true, user: created };
  };

  const toggleUserActive = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };

    // Last active Admin cannot be deactivated (FR-RBA-02)
    if (target.role === 'admin' && target.isActive) {
      const activeAdmins = users.filter((u) => u.role === 'admin' && u.isActive);
      if (activeAdmins.length <= 1) {
        return {
          ok: false,
          error: 'Admin aktif terakhir tidak dapat dinonaktifkan.',
        };
      }
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, isActive: !u.isActive } : u))
    );
    return { ok: true };
  };

  const findActiveUserByPin = (
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null
  ): UserAccount | null => {
    const cleaned = pin.trim();
    if (cleaned.length < 4) return null;

    // 1. Prioritize the currently logged-in active user regardless of selected POS branch
    if (loggedInUser) {
      const currentAccount =
        users.find((u) => u.id === loggedInUser.id) ?? loggedInUser;
      if (currentAccount.isActive && currentAccount.pin === cleaned) {
        return currentAccount;
      }
    }

    // 2. Prefer exact active branch match or admin
    const exactMatch = users.find(
      (u) =>
        u.isActive &&
        u.pin === cleaned &&
        (u.role === 'admin' || !branchId || u.branchId === branchId)
    );
    if (exactMatch) return exactMatch;

    // 3. Allow any active cashier operating another branch to verify using their own valid PIN
    return users.find((u) => u.isActive && u.pin === cleaned) ?? null;
  };

  const updateBranchPaperSize = (
    branchId: BranchId,
    receiptPaperSize: ReceiptPaperSize
  ) => {
    setBranchSettings((prev) => ({
      ...prev,
      [branchId]: { ...prev[branchId], receiptPaperSize },
    }));
  };

  const updateBranchDeviceSettings = (
    branchId: BranchId,
    patch: Partial<BranchSettings>
  ) => {
    setBranchSettings((prev) => ({
      ...prev,
      [branchId]: { ...prev[branchId], ...patch },
    }));
  };

  const updateMaxCustomAmount = (amount: number) => {
    setMaxCustomAmount(Math.max(0, Math.round(amount)));
  };

  const addDiscountPreset = (preset: Omit<DiscountPreset, 'id' | 'isActive'>) => {
    const created: DiscountPreset = {
      ...preset,
      id: `disc-${Date.now()}`,
      isActive: true,
    };
    setDiscountPresets((prev) => [...prev, created]);
  };

  const toggleDiscountPreset = (presetId: string) => {
    setDiscountPresets((prev) =>
      prev.map((d) => (d.id === presetId ? { ...d, isActive: !d.isActive } : d))
    );
  };

  const deleteDiscountPreset = (presetId: string) => {
    setDiscountPresets((prev) => prev.filter((d) => d.id !== presetId));
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        customers,
        transactions,
        stockMovements,
        stockTransfers,
        suppliers,
        supplierCompanies,
        users,
        branchSettings,
        maxCustomAmount,
        discountPresets,
        heldCarts,
        reviewFlags,
        toasts,
        showToast,
        dismissToast,
        confirmDialog,
        openConfirmDialog,
        closeConfirmDialog,
        completeSale,
        processReturnVoid,
        holdCart,
        removeHeldCart,
        addCustomer,
        toggleCustomerActive,
        getCustomerActiveDebt,
        getCustomerRemainingCreditLimit,
        addCategory,
        renameCategory,
        assignProductsToCategory,
        deleteCategory,
        addProduct,
        updateProduct,
        updateProductUnitPrices,
        toggleProductActive,
        importMokaProducts,
        receiveGoods,
        submitStockOpname,
        createAndShipTransfer,
        receiveTransfer,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addSupplierCompany,
        recordDebtInstallment,
        addUser,
        toggleUserActive,
        findActiveUserByPin,
        updateBranchPaperSize,
        updateBranchDeviceSettings,
        updateMaxCustomAmount,
        addDiscountPreset,
        toggleDiscountPreset,
        deleteDiscountPreset,
        addReviewFlag,
        resolveReviewFlag,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}

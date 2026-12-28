import { useEffect, useMemo, useRef, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CustomerModal } from '@/src/components/modal/pos/CustomerModal';
import { DiscountModal } from '@/src/components/modal/pos/DiscountModal';
import { PaymentModal } from '@/src/components/modal/pos/PaymentModal';
import { PosDeviceSettingsModal } from '@/src/components/modal/pos/PosDeviceSettingsModal';
import { ReceiptModal } from '@/src/components/modal/pos/ReceiptModal';
import { UnitPriceModal } from '@/src/components/modal/pos/UnitPriceModal';
import { CartPanel } from '@/src/components/pos/CartPanel';
import { CatalogPanel } from '@/src/components/pos/CatalogPanel';
import { PosTopBar } from '@/src/components/top-bar/PosTopBar';
import { useCatalog } from '@/src/context/CatalogContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useSales } from '@/src/context/SalesContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { TransactionHistoryPage } from '@/src/pages/pos/TransactionHistoryPage';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type {
  CartDiscount,
  CartItem,
  Customer,
  PaymentMethod,
  Product,
  ProductUnit,
  ProductVariantRow,
  Transaction,
} from '@/src/types/pos';
import {
  calculateCartTotals,
  formatRupiah,
  getEffectiveUnitCostForVariant,
  getEffectiveVariantPrice,
  getVariantStockAtBranch,
  isVariantPendingCost,
} from '@/src/utils/posHelpers';

interface PosPageProps {
  user: UserAccount;
  activeBranchId: BranchId;
  isOnline: boolean;
  activeView: 'cashier' | 'history';
  onChangeView: (view: 'cashier' | 'history') => void;
  onChangeBranch: (branchId: BranchId) => void;
  onBackToMenu: () => void;
  onToggleOnline: () => void;
  onLogout: () => void;
}

export function PosPage({
  user,
  activeBranchId,
  isOnline,
  activeView,
  onChangeView,
  onChangeBranch,
  onBackToMenu,
  onToggleOnline,
  onLogout,
}: PosPageProps) {
  const { products } = useCatalog();
  const { customers, addCustomer } = usePartners();
  const {
    heldCarts,
    holdCart,
    removeHeldCart,
    completeSale,
    processReturnVoid,
  } = useSales();
  const { getBranchInfo,maxCustomAmount } = useSettings();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false),
    [products]
  );
  const activeCustomers = useMemo(
    () => customers.filter((c) => c.isActive !== false),
    [customers]
  );

  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Active cart state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discount, setDiscount] = useState<CartDiscount | null>(null);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);

  // Highlight state for newly added cart item (1 second soft yellow highlight)
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  // Active modals
  const [activeProductForUnitModal, setActiveProductForUnitModal] =
    useState<Product | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showDeviceSettingsModal, setShowDeviceSettingsModal] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState<{
    transaction: Transaction;
    bannerLabel?: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const triggerHighlight = (itemId: string) => {
    setHighlightedItemId(itemId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedItemId(null);
    }, 1000);
  };

  const performBranchSwitch = (nextBranchId: BranchId) => {
    onChangeBranch(nextBranchId);
    setCartItems([]);
    setSelectedCustomer(null);
    setDiscount(null);
    setEditingTransaction(null);
    setActiveProductForUnitModal(null);
    setEditingCartItem(null);
    setShowCustomerModal(false);
    setShowDiscountModal(false);
    setShowPaymentModal(false);
    showToast(
      'success',
      `Berhasil beralih ke ${getBranchInfo(nextBranchId).name}.`,
      'Cabang Aktif Diubah'
    );
  };

  const handleBranchSwitch = (nextBranchId: BranchId) => {
    if (nextBranchId === activeBranchId) return;

    const hasUnpaidCart = cartItems.length > 0 || Boolean(editingTransaction);
    if (hasUnpaidCart) {
      const currentBranch = getBranchInfo(activeBranchId);
      const nextBranch = getBranchInfo(nextBranchId);
      openConfirmDialog({
        title: 'Keranjang Masih Berisi Barang',
        message: editingTransaction
          ? `Anda sedang merevisi nota ${editingTransaction.receiptNumber} di ${currentBranch.name}. Jika pindah ke ${nextBranch.name}, keranjang revisi akan dikosongkan.`
          : `Keranjang di ${currentBranch.name} masih berisi ${cartItems.length} item yang belum dibayar. Jika pindah ke ${nextBranch.name}, isi keranjang saat ini akan dikosongkan.`,
        confirmLabel: 'Kosongkan Keranjang & Pindah',
        cancelLabel: 'Batal Pindah Cabang',
        tone: 'danger',
        onConfirm: () => performBranchSwitch(nextBranchId),
      });
      return;
    }

    performBranchSwitch(nextBranchId);
  };

  // Held carts scoped to active branch
  const branchHeldCarts = useMemo(
    () => heldCarts.filter((h) => h.branchId === activeBranchId),
    [heldCarts, activeBranchId]
  );

  const canMergeCartItems = (
    existing: CartItem,
    incoming: Omit<CartItem, 'id'>
  ): boolean => {
    if (existing.locked || existing.isCustom || incoming.isCustom) return false;
    if (existing.productId !== incoming.productId) return false;
    if (existing.unitId !== incoming.unitId) return false;
    if ((existing.variantName ?? '') !== (incoming.variantName ?? '')) return false;
    if (Boolean(existing.isBulk) !== Boolean(incoming.isBulk)) return false;

    if (incoming.isNegotiated) {
      return (
        Boolean(existing.isNegotiated) &&
        Math.abs(existing.unitPrice - incoming.unitPrice) < 1e-4
      );
    }

    if (existing.transferRequest || incoming.transferRequest) {
      return false;
    }

    return !existing.isNegotiated && !incoming.isBulk;
  };

  const mergeCartItemPair = (
    existing: CartItem,
    incoming: Omit<CartItem, 'id'>
  ): CartItem => {
    const nextQty = existing.isBulk
      ? Number((existing.qty + incoming.qty).toFixed(3))
      : existing.qty + incoming.qty;

    if (!existing.isNegotiated) {
      return {
        ...existing,
        qty: nextQty,
        offlineStockExceeded: Boolean(
          existing.offlineStockExceeded || incoming.offlineStockExceeded
        ),
      };
    }

    const existingPackQty = existing.negotiatedPackQty ?? existing.qty;
    const incomingPackQty = incoming.negotiatedPackQty ?? incoming.qty;
    const isSamePack = Math.abs(existingPackQty - incomingPackQty) < 1e-6;

    let mergedPackQty: number;
    let mergedPackPrice: number;

    if (isSamePack) {
      mergedPackQty = existingPackQty;
      mergedPackPrice =
        existing.negotiatedPackPrice ??
        Math.round(existingPackQty * existing.unitPrice);
    } else if (
      !existing.isBulk &&
      Math.abs(existing.unitPrice - Math.round(existing.unitPrice)) < 1e-4
    ) {
      mergedPackQty = 1;
      mergedPackPrice = Math.round(existing.unitPrice);
    } else {
      mergedPackQty = Math.min(existingPackQty, incomingPackQty);
      mergedPackPrice = Math.round(mergedPackQty * existing.unitPrice);
    }

    return {
      ...existing,
      qty: nextQty,
      negotiatedPackQty: mergedPackQty,
      negotiatedPackPrice: mergedPackPrice,
      offlineStockExceeded: Boolean(
        existing.offlineStockExceeded || incoming.offlineStockExceeded
      ),
    };
  };

  const handleAddItemToCart = (newItem: Omit<CartItem, 'id'>) => {
    const existingEditable = cartItems.find((item) =>
      canMergeCartItems(item, newItem)
    );

    if (existingEditable) {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === existingEditable.id
            ? mergeCartItemPair(item, newItem)
            : item
        )
      );
      triggerHighlight(existingEditable.id);
    } else {
      const id = `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setCartItems((prev) => [...prev, { ...newItem, id }]);
      triggerHighlight(id);
    }

    setActiveProductForUnitModal(null);
    setEditingCartItem(null);
  };

  const handleOpenEditCartItem = (item: CartItem) => {
    if (item.locked || item.isCustom || !item.productId) return;
    const prod = products.find((p) => p.id === item.productId);
    if (!prod) return;
    setEditingCartItem(item);
    setActiveProductForUnitModal(prod);
  };

  const handleSaveCartItem = (updatedItem: Omit<CartItem, 'id'>) => {
    if (!editingCartItem) {
      handleAddItemToCart(updatedItem);
      return;
    }

    const editingId = editingCartItem.id;
    const mergeTarget = cartItems.find(
      (item) => item.id !== editingId && canMergeCartItems(item, updatedItem)
    );

    if (mergeTarget) {
      setCartItems((prev) =>
        prev
          .filter((item) => item.id !== editingId)
          .map((item) =>
            item.id === mergeTarget.id
              ? mergeCartItemPair(item, updatedItem)
              : item
          )
      );
      triggerHighlight(mergeTarget.id);
    } else {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === editingId ? { ...updatedItem, id: editingId } : item
        )
      );
      triggerHighlight(editingId);
    }

    setActiveProductForUnitModal(null);
    setEditingCartItem(null);
  };

  // Direct Barcode Scan per Unit / Variant (FR-POS-02 & FR-POS-03):
  // Online rejects if exceeds branch stock; Offline warns and marks for Admin Review.
  const handleBarcodeUnitScan = (
    product: Product,
    unit: ProductUnit,
    variant?: ProductVariantRow
  ) => {
    const effectivePrice = variant ? variant.price : unit.price;
    if (effectivePrice <= 0) {
      setActiveProductForUnitModal(product);
      return;
    }

    const branchStock = variant
      ? getVariantStockAtBranch(product, variant.variantName, activeBranchId)
      : product.stockByBranch[activeBranchId] ?? 0;
    const targetVariantKey = variant?.variantName ?? '';
    const alreadyInCartBase = cartItems
      .filter(
        (item) =>
          !item.locked &&
          item.productId === product.id &&
          (item.variantName ?? '') === targetVariantKey
      )
      .reduce((sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty), 0);

    const exceedsStock = alreadyInCartBase + unit.conversion > branchStock;
    if (exceedsStock && isOnline) {
      showToast(
        'error',
        `Stok ${variant ? `${product.name} - ${variant.variantName}` : product.name} tidak mencukupi untuk 1 ${unit.label}.`
      );
      return;
    }

    const displayName = variant
      ? `${product.name} - ${variant.variantName}`
      : product.name;

    handleAddItemToCart({
      productId: product.id,
      name: displayName,
      unitId: unit.id,
      unitLabel: unit.label,
      variantId: variant?.id,
      variantName: variant?.variantName,
      qty: 1,
      unitPrice: effectivePrice,
      standardUnitPrice: effectivePrice,
      internalUnitCost: getEffectiveUnitCostForVariant(
        product,
        unit,
        variant?.variantName
      ),
      baseUnitsPerQty: unit.conversion,
      isPendingCost: variant
        ? isVariantPendingCost(product, variant.variantName)
        : product.costStatus === 'pending',
      isNegotiated: false,
      offlineStockExceeded: exceedsStock && !isOnline,
    });
    showToast(
      exceedsStock && !isOnline ? 'error' : 'success',
      exceedsStock && !isOnline
        ? `Mode Offline: 1 ${unit.label} ${displayName} melebihi stok — akan masuk Tinjauan Admin.`
        : `Scan masuk keranjang: 1 ${unit.label} ${displayName}`
    );
  };

  const handleAddCustomItem = (description: string, amount: number) => {
    if(isOnline && amount>maxCustomAmount){
      showToast('warning','Nominal melebihi batas item custom toko.');
      return;
    }
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const customItem: CartItem = {
      id,
      productId: null,
      name: description,
      unitId: 'custom',
      unitLabel: 'ITEM',
      qty: 1,
      unitPrice: amount,
      standardUnitPrice: amount,
      internalUnitCost: 0,
      baseUnitsPerQty: 0,
      isCustom: true,
    };
    setCartItems((prev) => [...prev, customItem]);
    triggerHighlight(id);
    showToast('success', `Item Custom "${description}" ditambahkan ke keranjang.`);
  };

  const handleUpdateQty = (itemId: string, nextQty: number) => {
    let blockedOnline = false;
    let warnedOffline = false;

    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId || item.locked) return item;
        if (item.productId) {
          const prod = products.find((p) => p.id === item.productId);
          if (prod) {
            const branchStock = item.variantName
              ? getVariantStockAtBranch(prod, item.variantName, activeBranchId)
              : prod.stockByBranch[activeBranchId] ?? 0;
            const otherSameProductBase = prev
              .filter(
                (other) =>
                  other.id !== itemId &&
                  !other.locked &&
                  other.productId === item.productId &&
                  (other.variantName ?? '') === (item.variantName ?? '')
              )
              .reduce(
                (sum, other) =>
                  sum + Math.round(other.qty * other.baseUnitsPerQty),
                0
              );
            const needed =
              otherSameProductBase + Math.round(nextQty * item.baseUnitsPerQty);
            if (needed > branchStock) {
              if (isOnline) {
                blockedOnline = true;
                return item;
              }
              warnedOffline = true;
              return { ...item, qty: nextQty, offlineStockExceeded: true };
            }
          }
        }
        return { ...item, qty: nextQty, offlineStockExceeded: false };
      })
    );

    if (blockedOnline) {
      showToast('error', 'Jumlah melebihi stok yang tersedia di cabang ini.');
    } else if (warnedOffline) {
      showToast(
        'error',
        'Mode Offline: Jumlah melebihi stok cabang — akan masuk Daftar Tinjauan Admin.'
      );
    }
  };

  const handleChangeUnit = (itemId: string, nextUnitId: string) => {
    let blockedOnlineLabel: string | null = null;
    let warnedOffline = false;

    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId || item.locked || !item.productId) return item;
        const prod = products.find((p) => p.id === item.productId);
        const unit = prod?.units.find((u) => u.id === nextUnitId);
        if (!prod || !unit) return item;

        const branchStock = item.variantName
          ? getVariantStockAtBranch(prod, item.variantName, activeBranchId)
          : prod.stockByBranch[activeBranchId] ?? 0;
        const otherSameProductBase = prev
          .filter(
            (other) =>
              other.id !== itemId &&
              !other.locked &&
              other.productId === item.productId &&
              (other.variantName ?? '') === (item.variantName ?? '')
          )
          .reduce(
            (sum, other) => sum + Math.round(other.qty * other.baseUnitsPerQty),
            0
          );
        const needed =
          otherSameProductBase + Math.round(item.qty * unit.conversion);

        if (needed > branchStock && isOnline) {
          blockedOnlineLabel = unit.label;
          return item;
        }
        if (needed > branchStock && !isOnline) {
          warnedOffline = true;
        }

        const effectivePrice = getEffectiveVariantPrice(
          prod,
          unit.id,
          item.variantName
        );

        return {
          ...item,
          unitId: unit.id,
          unitLabel: unit.label,
          unitPrice: effectivePrice,
          standardUnitPrice: effectivePrice,
          internalUnitCost: getEffectiveUnitCostForVariant(
            prod,
            unit,
            item.variantName
          ),
          baseUnitsPerQty: unit.conversion,
          isPendingCost: item.variantName
            ? isVariantPendingCost(prod, item.variantName)
            : prod.costStatus === 'pending',
          isNegotiated: false,
          negotiatedPackQty: undefined,
          negotiatedPackPrice: undefined,
          offlineStockExceeded: needed > branchStock && !isOnline,
        };
      })
    );

    if (blockedOnlineLabel) {
      showToast('error', `Stok tidak cukup untuk satuan ${blockedOnlineLabel}.`);
    } else if (warnedOffline) {
      showToast(
        'error',
        'Mode Offline: Konversi satuan melebihi stok cabang — akan masuk Daftar Tinjauan Admin.'
      );
    }
  };

  const handleRemoveItem = (itemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId || item.locked));
  };

  const executeClearCart = () => {
    setCartItems([]);
    setDiscount(null);
    setSelectedCustomer(null);
    setEditingTransaction(null);
  };

  const handleClearCart = () => {
    if (cartItems.length === 0 && !editingTransaction) return;
    openConfirmDialog({
      title: editingTransaction
        ? 'Batalkan Revisi Nota?'
        : 'Hapus Semua Isi Keranjang?',
      message: editingTransaction
        ? `Revisi nota ${editingTransaction.receiptNumber} akan dibatalkan dan barang tambahan yang belum dibayar akan dikosongkan.`
        : `Seluruh ${cartItems.length} item di keranjang belanja akan dihapus. Lanjutkan?`,
      confirmLabel: editingTransaction ? 'Ya, Batalkan Revisi' : 'Ya, Hapus Semua',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        executeClearCart();
        showToast(
          'success',
          editingTransaction
            ? 'Revisi nota dibatalkan.'
            : 'Keranjang belanja berhasil dikosongkan.',
          'Keranjang Dikosongkan'
        );
      },
    });
  };

  const handleRequestLogout = () => {
    const hasUnpaidCart = cartItems.length > 0;
    openConfirmDialog({
      title: hasUnpaidCart ? 'Masih Ada Barang di Keranjang!' : 'Konfirmasi Keluar Akun',
      message: hasUnpaidCart
        ? `Masih ada ${cartItems.length} item di keranjang belanja yang belum dibayar. Jika keluar sekarang, isi keranjang akan hilang. Tetap keluar?`
        : `Anda akan keluar dari akun ${user.fullName} dan kembali ke layar Login.`,
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        onLogout();
      },
    });
  };

  const handleHoldCart = () => {
    if (cartItems.length === 0 || editingTransaction) return;
    holdCart({
      branchId: activeBranchId,
      customer: selectedCustomer,
      items: cartItems,
      discount,
    });
    setCartItems([]);
    setSelectedCustomer(null);
    setDiscount(null);
    showToast('success', 'Transaksi disimpan sementara (Ditahan).');
  };

  const handleResumeHeldCart = (heldId: string) => {
    const target = heldCarts.find((h) => h.id === heldId);
    if (!target) return;
    setCartItems(target.items);
    setSelectedCustomer(target.customer);
    setDiscount(target.discount);
    removeHeldCart(heldId);
    showToast('success', 'Transaksi yang ditahan telah dibuka kembali.');
  };

  const handleDeleteHeldCart = (heldId: string) => {
    removeHeldCart(heldId);
  };

  const handleAddCustomer = async (
    customerInput: Pick<Customer, 'name' | 'phone' | 'type'>
  ): Promise<Customer | null> => {
    const created = await addCustomer({
      ...customerInput,
      originBranchId: activeBranchId,
    });
    if (!created) return null;
    showToast('success', `Pelanggan "${created.name}" berhasil disimpan.`);
    return created;
  };

  const handleStartEditRevision = (trx: Transaction) => {
    if(!isOnline || (trx.offlineCreatedAt && !trx.syncedAt)) {
      showToast('warning','Hubungkan perangkat dan sinkronkan nota sebelum merevisi.');
      return;
    }
    const lockedItems: CartItem[] = trx.items.map((item) => ({
      ...item,
      locked: true,
    }));
    setEditingTransaction(trx);
    setCartItems(lockedItems);
    setSelectedCustomer(trx.customer);
    setDiscount(
      trx.discountAmount > 0
        ? {
            type: 'amount',
            value: trx.discountAmount,
            label: trx.discountLabel ?? 'Diskon Nota',
          }
        : null
    );
    onChangeView('cashier');
    showToast(
      'success',
      `Nota ${trx.receiptNumber} dibuka. Item lama terkunci, silakan tambah barang baru.`
    );
  };

  const totals = calculateCartTotals(cartItems, discount);
  const amountDue = editingTransaction
    ? Math.max(0, totals.total - editingTransaction.total)
    : totals.total;

  const handleCompletePayment = async (payload: {
    paymentMethod: PaymentMethod;
    amountPaid: number;
    changeAmount: number;
    id: string;
    pin: string;
  }) => {
    const result = await completeSale({
      branchId: activeBranchId,
      cartItems,
      selectedCustomer,
      discount,
      editingTransaction,
      ...payload,
    });

    setShowPaymentModal(false);
    setEditingTransaction(null);
    setCartItems([]);
    setSelectedCustomer(null);
    setDiscount(null);
    setReceiptPreview(result);
    showToast(
      'success',
      result.bannerLabel
        ? `Revisi nota ${result.transaction.receiptNumber} berhasil disimpan.`
        : `Transaksi ${result.transaction.receiptNumber} berhasil dibayar.`,
      result.bannerLabel ? 'Revisi Nota Berhasil' : !isOnline ? 'Tersimpan di perangkat, menunggu sinkronisasi' : 'Transaksi Berhasil'
    );
  };

  const handleConfirmReturnVoid = async (payload: {
    transactionId: string;
    selectedItemIds: string[];
    reason: string;
    pin: string;
    isResellable: boolean;
  }, transaction: Transaction) => {
    const res = await processReturnVoid(payload, transaction);
    if (!res) return;
    const stockMsg = res.restoredStock
      ? 'stok cabang dikembalikan.'
      : 'stok tidak dikembalikan (barang rusak/tidak layak jual).';
    showToast(
      'success',
      res.isFullVoid
        ? `Nota ${res.receiptNumber} berhasil di-Void, ${stockMsg}`
        : `Retur ${res.returnedCount} item diproses, ${stockMsg}`,
      res.isFullVoid ? 'Nota Di-Void' : 'Retur Berhasil'
    );
  };

  const getAlreadyInCartBaseForProduct = useMemo(
    () => (variantName?: string) => {
      if (!activeProductForUnitModal) return 0;
      const vKey = variantName ?? '';
      return cartItems
        .filter(
          (item) =>
            !item.locked &&
            item.id !== editingCartItem?.id &&
            item.productId === activeProductForUnitModal.id &&
            (item.variantName ?? '') === vKey
        )
        .reduce(
          (sum, item) => sum + Math.round(item.qty * item.baseUnitsPerQty),
          0
        );
    },
    [activeProductForUnitModal, cartItems, editingCartItem]
  );

  return (
    <div className="h-dvh w-full bg-[#F6F5F0] flex flex-col overflow-hidden">
      {activeView === 'cashier' ? (
        <main className="flex-1 w-full max-w-[1800px] mx-auto flex min-h-0 overflow-hidden relative">
          <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
            <PosTopBar
              user={user}
              activeBranchId={activeBranchId}
              isOnline={isOnline}
              activeView={activeView}
              onChangeBranch={handleBranchSwitch}
              onBackToMenu={onBackToMenu}
              onBackToCashier={() => onChangeView('cashier')}
              onToggleOnline={onToggleOnline}
              onToggleHistory={() => onChangeView('history')}
              onOpenDeviceSettings={() => setShowDeviceSettingsModal(true)}
              onLogout={handleRequestLogout}
            />

            <CatalogPanel
              activeBranchId={activeBranchId}
              isOnline={isOnline}
              products={activeProducts}
              onSelectProduct={(product) => {
                setEditingCartItem(null);
                setActiveProductForUnitModal(product);
              }}
              onBarcodeUnitScan={handleBarcodeUnitScan}
              onAddCustomItem={handleAddCustomItem}
            />

            {/* Sticky Mobile/Tablet Bottom Cart Bar (< lg) */}
            <div className="lg:hidden px-3 py-2.5 bg-[#FCFBF8] border-t border-[#DFE5DC] flex items-center justify-between gap-2.5 shrink-0 shadow-[0_-8px_20px_-10px_rgba(28,52,44,0.12)]">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#526B65] truncate">
                  {cartItems.length} item ·{' '}
                  {selectedCustomer ? selectedCustomer.name : 'Pelanggan Umum'}
                </p>
                <p className="text-sm font-extrabold text-[#1C342C] tabular-nums">
                  {formatRupiah(amountDue)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileCartOpen(true)}
                className="h-10 px-4 rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Keranjang ({cartItems.length})</span>
              </button>
            </div>
          </div>

          {/* Desktop Side Cart Panel (lg+) */}
          <div className="hidden lg:flex h-full shrink-0">
            <CartPanel
              items={cartItems}
              products={products}
              selectedCustomer={selectedCustomer}
              discount={discount}
              heldCarts={branchHeldCarts}
              editingTransaction={editingTransaction}
              highlightedItemId={highlightedItemId}
              onOpenCustomerModal={() => setShowCustomerModal(true)}
              onOpenDiscountModal={() => setShowDiscountModal(true)}
              onHoldCart={handleHoldCart}
              onResumeHeldCart={handleResumeHeldCart}
              onDeleteHeldCart={handleDeleteHeldCart}
              onClearCart={handleClearCart}
              onCancelEditRevision={handleClearCart}
              onEditItem={handleOpenEditCartItem}
              onUpdateQty={handleUpdateQty}
              onChangeUnit={handleChangeUnit}
              onRemoveItem={handleRemoveItem}
              onOpenPayment={() => setShowPaymentModal(true)}
            />
          </div>

          {/* Mobile/Tablet Cart Drawer (< lg) */}
          <AnimatePresence>
            {mobileCartOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-40 lg:hidden flex justify-end bg-[#1C342C]/40"
                onClick={() => setMobileCartOpen(false)}
              >
                <motion.div
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full sm:max-w-[420px] h-full flex"
                >
                  <CartPanel
                    items={cartItems}
                    products={products}
                    selectedCustomer={selectedCustomer}
                    discount={discount}
                    heldCarts={branchHeldCarts}
                    editingTransaction={editingTransaction}
                    highlightedItemId={highlightedItemId}
                    onOpenCustomerModal={() => setShowCustomerModal(true)}
                    onOpenDiscountModal={() => setShowDiscountModal(true)}
                    onHoldCart={handleHoldCart}
                    onResumeHeldCart={handleResumeHeldCart}
                    onDeleteHeldCart={handleDeleteHeldCart}
                    onClearCart={handleClearCart}
                    onCancelEditRevision={handleClearCart}
                    onEditItem={handleOpenEditCartItem}
                    onUpdateQty={handleUpdateQty}
                    onChangeUnit={handleChangeUnit}
                    onRemoveItem={handleRemoveItem}
                    onOpenPayment={() => {
                      setMobileCartOpen(false);
                      setShowPaymentModal(true);
                    }}
                    onCloseMobileCart={() => setMobileCartOpen(false)}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      ) : (
        <div className="flex-1 w-full max-w-[1800px] mx-auto flex flex-col min-h-0 overflow-hidden">
          <PosTopBar
            user={user}
            activeBranchId={activeBranchId}
            isOnline={isOnline}
            activeView={activeView}
            onChangeBranch={handleBranchSwitch}
            onBackToMenu={onBackToMenu}
            onBackToCashier={() => onChangeView('cashier')}
            onToggleOnline={onToggleOnline}
            onToggleHistory={() => onChangeView('cashier')}
            onOpenDeviceSettings={() => setShowDeviceSettingsModal(true)}
            onLogout={handleRequestLogout}
          />
          <TransactionHistoryPage
            activeBranchId={activeBranchId}
            onReprintReceipt={(trx) =>
              setReceiptPreview({
                transaction: trx,
                bannerLabel: 'SALINAN CETAK ULANG',
              })
            }
            onEditAddItems={handleStartEditRevision}
            onConfirmReturnVoid={handleConfirmReturnVoid}
          />
        </div>
      )}

      {/* Modals */}
      {activeProductForUnitModal && (
        <UnitPriceModal
          key={
            editingCartItem
              ? `edit-${editingCartItem.id}`
              : `add-${activeProductForUnitModal.id}`
          }
          activeBranchId={activeBranchId}
          product={activeProductForUnitModal}
          isOnline={isOnline}
          getAlreadyInCartBase={getAlreadyInCartBaseForProduct}
          editingItem={editingCartItem ?? undefined}
          onClose={() => {
            setActiveProductForUnitModal(null);
            setEditingCartItem(null);
          }}
          onConfirmAdd={handleSaveCartItem}
        />
      )}

      {showDiscountModal && (
        <DiscountModal
          items={cartItems}
          currentDiscount={discount}
          userRole={user.role}
          onClose={() => setShowDiscountModal(false)}
          onApplyDiscount={setDiscount}
        />
      )}

      {showPaymentModal && (
        <PaymentModal
          amountDue={amountDue}
          isRevision={Boolean(editingTransaction)}
          revisionLabel={
            editingTransaction
              ? `REVISI KE-${editingTransaction.revisionCount + 1}`
              : undefined
          }
          onClose={() => setShowPaymentModal(false)}
          onCompletePayment={handleCompletePayment}
        />
      )}

      {showCustomerModal && (
        <CustomerModal
          customers={activeCustomers}
          selectedCustomer={selectedCustomer}
          onClose={() => setShowCustomerModal(false)}
          onSelectCustomer={setSelectedCustomer}
          onAddCustomer={handleAddCustomer}
        />
      )}

      {showDeviceSettingsModal && (
        <PosDeviceSettingsModal
          activeBranchId={activeBranchId}
          onClose={() => setShowDeviceSettingsModal(false)}
        />
      )}

      {receiptPreview && (
        <ReceiptModal
          transaction={receiptPreview.transaction}
          bannerLabel={receiptPreview.bannerLabel}
          onClose={() => setReceiptPreview(null)}
        />
      )}
    </div>
  );
}

import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDownToLine, Bell, Package } from 'lucide-react';
import {
  LowStockAlarmModal,
  type LowStockAlertItem,
} from '@/src/components/modal/store-management/LowStockAlarmModal';
import { StockOverviewTable } from '@/src/components/store-management/stock/StockOverviewTable';
import { StockReceiveForm } from '@/src/components/store-management/stock/StockReceiveForm';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { BranchId, UserAccount } from '@/src/types/auth';
import type { MarginWarningItem } from '@/src/types/pos';
import {
  calculateMovingAverageCost,
  formatMultiUnitStock,
  getBaseCostPerStandardUnit,
  getReceiveUnitsForProduct,
  getTotalStockAllBranches,
  roundCostPrecision,
} from '@/src/utils/posHelpers';

type SubTab = 'overview' | 'receive';

interface StockManagementPageProps {
  user: UserAccount;
}

export function StockManagementPage({ user }: StockManagementPageProps) {
  const { products, updateProductUnitPrices } = useCatalog();
  const { suppliers, supplierCompanies } = usePartners();
  const { stockMovements, receiveGoods } = useInventory();
  const { activeBranches, getBranchInfo } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [overviewSearch, setOverviewSearch] = useState('');
  const deferredOverviewSearch = useDeferredValue(overviewSearch);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null
  );
  const [ledgerBranchFilter, setLedgerBranchFilter] = useState<
    'ALL' | BranchId
  >('ALL');

  // Penerimaan Barang state — dimulai kosong/netral dengan placeholder agar aman di toko baru
  const [rcvBranchId, setRcvBranchId] = useState<BranchId>('');
  const [rcvSupplierId, setRcvSupplierId] = useState<string>('');
  const [rcvProductId, setRcvProductId] = useState<string>('');
  const [rcvUnitId, setRcvUnitId] = useState<string>('');
  const [rcvQty, setRcvQty] = useState<string>('');
  const [rcvPrice, setRcvPrice] = useState<string>('');
  const [rcvNote, setRcvNote] = useState<string>('');
  const [postReceivePriceEditor, setPostReceivePriceEditor] = useState<{
    productId: string;
    warnings: MarginWarningItem[];
  } | null>(null);
  const [priceEditDrafts, setPriceEditDrafts] = useState<
    Record<string, string>
  >({});

  // Low stock alarm modal
  const [showAlarmModal, setShowAlarmModal] = useState(false);

  const matchesSearch = (prod: (typeof products)[number], rawQ: string) => {
    const q = rawQ.trim().toLowerCase();
    if (!q) return true;
    const matchesUnitBarcode = prod.units.some((u) =>
      u.barcode.toLowerCase().includes(q)
    );
    const matchesVariant = (prod.variants ?? []).some(
      (v) =>
        v.variantName.toLowerCase().includes(q) ||
        v.barcode.toLowerCase().includes(q)
    );
    return (
      prod.name.toLowerCase().includes(q) ||
      (prod.brand ?? '').toLowerCase().includes(q) ||
      prod.category.toLowerCase().includes(q) ||
      prod.barcode.toLowerCase().includes(q) ||
      matchesUnitBarcode ||
      matchesVariant
    );
  };

  // Compute low stock pairs across active branches
  const lowStockAlerts = useMemo(() => {
    const list: LowStockAlertItem[] = [];

    for (const prod of products) {
      const comp = supplierCompanies.find((c) => c.id === prod.supplierId);
      const sup = suppliers.find(
        (s) => (s.companyId ?? s.id) === prod.supplierId
      );
      for (const b of activeBranches) {
        if ((prod.stockByBranch[b.id] ?? 0) <= prod.minStockBase) {
          list.push({
            productId: prod.id,
            productName: prod.name,
            branchId: b.id,
            stockText: formatMultiUnitStock(prod, b.id),
            supplierName: comp?.name ?? sup?.companyName ?? 'Supplier Utama',
            salesName: sup?.salesName ?? '',
            whatsapp: sup?.whatsapp || '',
          });
        }
      }
    }
    return list;
  }, [products, suppliers, supplierCompanies, activeBranches]);

  const filteredOverviewProducts = useMemo(
    () => products.filter((prod) => matchesSearch(prod, deferredOverviewSearch)),
    [products, deferredOverviewSearch]
  );

  // Selected product & ledger for Kartu Stok
  const selectedProduct = useMemo(
    () =>
      selectedProductId
        ? products.find((p) => p.id === selectedProductId) ?? null
        : null,
    [products, selectedProductId]
  );

  const productMovements = useMemo(() => {
    if (!selectedProduct) return [];
    return stockMovements.filter((m) => {
      if (m.productId !== selectedProduct.id) return false;
      if (ledgerBranchFilter !== 'ALL' && m.branchId !== ledgerBranchFilter) {
        return false;
      }
      return true;
    });
  }, [stockMovements, selectedProduct, ledgerBranchFilter]);

  // Penerimaan Barang Moving Average Preview
  const rcvProduct = useMemo(
    () =>
      rcvProductId ? products.find((p) => p.id === rcvProductId) ?? null : null,
    [products, rcvProductId]
  );
  const receiveUnits = useMemo(
    () => (rcvProduct ? getReceiveUnitsForProduct(rcvProduct) : []),
    [rcvProduct]
  );
  const rcvUnit = useMemo(
    () =>
      rcvUnitId ? receiveUnits.find((u) => u.id === rcvUnitId) ?? null : null,
    [receiveUnits, rcvUnitId]
  );
  const parsedRcvQty = Math.max(0, Number(rcvQty) || 0);
  const parsedRcvPrice = Math.max(0, Number(rcvPrice) || 0);

  const movingAvgPreview = useMemo(() => {
    if (
      !rcvProduct ||
      !rcvUnit ||
      rcvUnit.conversion <= 0 ||
      parsedRcvQty <= 0 ||
      parsedRcvPrice <= 0
    ) {
      return null;
    }
    const oldTotalBase = getTotalStockAllBranches(rcvProduct);
    const wasPending = rcvProduct.costStatus === 'pending';
    const oldBaseCost = getBaseCostPerStandardUnit(rcvProduct);
    const incomingBase = roundCostPrecision(
      parsedRcvQty * rcvUnit.conversion,
      4
    );
    const incomingBaseCost = roundCostPrecision(
      parsedRcvPrice / rcvUnit.conversion,
      4
    );

    const newBaseCost =
      wasPending || oldTotalBase <= 0 || oldBaseCost <= 0
        ? incomingBaseCost
        : calculateMovingAverageCost(
            oldTotalBase,
            oldBaseCost,
            incomingBase,
            incomingBaseCost
          );

    const displayScale = rcvProduct.isBulk ? 1000 : 1;
    const unitShort = rcvProduct.isBulk
      ? rcvProduct.parentUnitConfig?.unitFamily === 'volume'
        ? 'liter'
        : 'kg'
      : rcvProduct.units.find((u) => u.conversion >= 1)?.shortLabel ??
        rcvProduct.units[0]?.shortLabel ??
        'pcs';

    const marginWarnings: MarginWarningItem[] = [];
    for (const u of rcvProduct.units) {
      if (u.price <= 0) continue;
      const newUnitCost = roundCostPrecision(newBaseCost * u.conversion, 4);
      const marginPercent = ((u.price - newUnitCost) / u.price) * 100;
      if (u.price <= newUnitCost || marginPercent < 5) {
        marginWarnings.push({
          unitId: u.id,
          unitLabel: u.label,
          currentSellPrice: u.price,
          newCostPrice: newUnitCost,
          marginPercent: roundCostPrecision(marginPercent, 1),
          isLoss: u.price <= newUnitCost,
        });
      }
    }

    return {
      wasPending,
      oldDisplayCost: roundCostPrecision(oldBaseCost * displayScale, 4),
      incomingDisplayCost: roundCostPrecision(
        incomingBaseCost * displayScale,
        4
      ),
      newDisplayCost: roundCostPrecision(newBaseCost * displayScale, 4),
      incomingBase,
      unitShort,
      marginWarnings,
    };
  }, [rcvProduct, rcvUnit, parsedRcvQty, parsedRcvPrice]);

  const handleProductChangeForReceive = (prodId: string) => {
    setRcvProductId(prodId);
    setRcvUnitId('');
    setRcvPrice('');
    setPostReceivePriceEditor(null);
    const p = products.find((item) => item.id === prodId);
    if (p && p.supplierId && supplierCompanies.some((c) => c.id === p.supplierId)) {
      setRcvSupplierId(p.supplierId);
    }
  };

  const handleSubmitReceive = () => {
    if (!rcvBranchId) {
      showToast(
        'error',
        'Pilih cabang penerima terlebih dahulu.',
        'Input Belum Lengkap'
      );
      return;
    }
    if (!rcvProduct) {
      showToast(
        'error',
        'Pilih barang yang diterima terlebih dahulu.',
        'Input Belum Lengkap'
      );
      return;
    }
    if (!rcvUnit) {
      showToast(
        'error',
        'Pilih satuan terima terlebih dahulu.',
        'Input Belum Lengkap'
      );
      return;
    }
    if (parsedRcvQty <= 0 || parsedRcvPrice <= 0) {
      showToast(
        'error',
        'Jumlah diterima dan harga beli wajib diisi lebih dari 0.',
        'Input Tidak Valid'
      );
      return;
    }
    const comp = supplierCompanies.find((c) => c.id === rcvSupplierId);
    const sup = suppliers.find((s) => (s.companyId ?? s.id) === rcvSupplierId);
    const supplierDisplayName = comp?.name ?? sup?.companyName ?? 'Supplier Umum';
    const branchName = getBranchInfo(rcvBranchId).name;

    openConfirmDialog({
      title: 'Konfirmasi Posting Penerimaan Barang',
      message: `Posting penerimaan ${parsedRcvQty} ${rcvUnit.label} ${rcvProduct.name} dari ${supplierDisplayName} ke ${branchName}? Stok cabang dan HPP Moving Average akan langsung diperbarui.`,
      confirmLabel: 'Ya, Posting Penerimaan',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: () => {
        const res = receiveGoods({
          branchId: rcvBranchId,
          productId: rcvProduct.id,
          supplierName: supplierDisplayName,
          unitId: rcvUnit.id,
          qtyInUnit: parsedRcvQty,
          purchasePricePerUnit: parsedRcvPrice,
          actorName: user.fullName,
          note: rcvNote.trim() || undefined,
        });

        if (res && res.marginWarnings.length > 0) {
          const drafts: Record<string, string> = {};
          res.marginWarnings.forEach((w) => {
            drafts[w.unitId] = String(w.currentSellPrice);
          });
          setPriceEditDrafts(drafts);
          setPostReceivePriceEditor({
            productId: res.productId,
            warnings: res.marginWarnings,
          });
        } else {
          setPostReceivePriceEditor(null);
        }

        showToast(
          'success',
          res?.activatedPendingCost
            ? `Penerimaan berhasil dicatat & HPP "${rcvProduct.name}" resmi diaktifkan untuk seluruh cabang.`
            : `Penerimaan ${parsedRcvQty} ${rcvUnit.label} ${rcvProduct.name} ke ${branchName} berhasil dicatat & HPP rata-rata diperbarui.`,
          'Penerimaan Barang Berhasil'
        );
        setRcvQty('');
        setRcvPrice('');
        setRcvNote('');
      },
    });
  };

  const handleSaveAdjustedPrices = () => {
    if (!postReceivePriceEditor) return;
    const priceMap: Record<string, number> = {};
    for (const w of postReceivePriceEditor.warnings) {
      const val = Number(priceEditDrafts[w.unitId]);
      if (!val || val <= 0) {
        showToast(
          'error',
          `Harga jual untuk ${w.unitLabel} harus lebih dari 0.`
        );
        return;
      }
      priceMap[w.unitId] = val;
    }
    updateProductUnitPrices(postReceivePriceEditor.productId, priceMap);
    setPostReceivePriceEditor(null);
    showToast(
      'success',
      'Harga jual satuan berhasil diperbarui untuk seluruh cabang & Kasir.',
      'Harga Jual Diperbarui'
    );
  };

  const priceEditorProduct = postReceivePriceEditor
    ? products.find((p) => p.id === postReceivePriceEditor.productId) ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* Header + Alarm Stok Menipis Bell */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Stok &amp; Penerimaan Barang
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Pantau stok cabang, kartu mutasi stok, dan pencatatan penerimaan barang (HPP Moving Average)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAlarmModal(true)}
          className="min-h-[44px] px-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Bell className="w-4 h-4 text-amber-700" />
          <span>Alarm Stok Menipis</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-700 text-[#FCFBF8] text-xs font-extrabold tabular-nums">
            {lowStockAlerts.length}
          </span>
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC]">
        <button
          type="button"
          onClick={() => setSubTab('overview')}
          className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'overview'
              ? 'bg-[#1C342C] text-[#FCFBF8]'
              : 'text-[#435B4D] hover:text-[#1C342C]'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>
            {activeBranches.length <= 1
              ? 'Stok & Kartu Stok'
              : `Stok ${activeBranches.length} Cabang & Kartu Stok`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('receive')}
          className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'receive'
              ? 'bg-[#1C342C] text-[#FCFBF8]'
              : 'text-[#435B4D] hover:text-[#1C342C]'
          }`}
        >
          <ArrowDownToLine className="w-4 h-4" />
          <span>Penerimaan Barang</span>
        </button>
      </div>

      {subTab === 'overview' && (
        <StockOverviewTable
          products={filteredOverviewProducts}
          selectedProductId={selectedProductId}
          selectedProduct={selectedProduct}
          movements={productMovements}
          ledgerBranchFilter={ledgerBranchFilter}
          searchQuery={overviewSearch}
          onSearchChange={(q) => {
            setOverviewSearch(q);
            setSelectedProductId(null);
          }}
          onSelectProduct={setSelectedProductId}
          onChangeBranchFilter={setLedgerBranchFilter}
        />
      )}

      {subTab === 'receive' && (
        <StockReceiveForm
          products={products}
          supplierCompanies={supplierCompanies}
          receiveUnits={receiveUnits}
          rcvBranchId={rcvBranchId}
          rcvSupplierId={rcvSupplierId}
          rcvProductId={rcvProductId}
          rcvUnitId={rcvUnitId}
          rcvProduct={rcvProduct}
          rcvUnit={rcvUnit}
          rcvQty={rcvQty}
          rcvPrice={rcvPrice}
          rcvNote={rcvNote}
          movingAvgPreview={movingAvgPreview}
          postReceivePriceEditor={
            postReceivePriceEditor && priceEditorProduct
              ? {
                  product: priceEditorProduct,
                  warnings: postReceivePriceEditor.warnings,
                }
              : null
          }
          priceEditDrafts={priceEditDrafts}
          onBranchChange={setRcvBranchId}
          onSupplierChange={setRcvSupplierId}
          onProductChange={handleProductChangeForReceive}
          onUnitChange={setRcvUnitId}
          onQtyChange={setRcvQty}
          onPriceChange={setRcvPrice}
          onNoteChange={setRcvNote}
          onSubmit={handleSubmitReceive}
          onPriceEditDraftChange={(unitId, val) =>
            setPriceEditDrafts((prev) => ({ ...prev, [unitId]: val }))
          }
          onSaveAdjustedPrices={handleSaveAdjustedPrices}
          onDismissPriceEditor={() => setPostReceivePriceEditor(null)}
        />
      )}

      {showAlarmModal && (
        <LowStockAlarmModal
          alerts={lowStockAlerts}
          onClose={() => setShowAlarmModal(false)}
        />
      )}
    </div>
  );
}

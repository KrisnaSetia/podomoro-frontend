import { useDeferredValue, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Bell,
  ClipboardCheck,
  Package,
} from 'lucide-react';
import {
  LowStockAlarmModal,
  type LowStockAlertItem,
} from '@/src/components/modal/store-management/LowStockAlarmModal';
import { WhatsAppPreviewModal } from '@/src/components/modal/store-management/WhatsAppPreviewModal';
import {
  getOpnameUnitsForProduct,
  StockOpnameSection,
} from '@/src/components/store-management/stock/StockOpnameSection';
import { StockOverviewTable } from '@/src/components/store-management/stock/StockOverviewTable';
import { StockReceiveForm } from '@/src/components/store-management/stock/StockReceiveForm';
import { useCatalog } from '@/src/context/CatalogContext';
import { useInventory } from '@/src/context/InventoryContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { OPNAME_REASONS } from '@/src/data/posData';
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

type SubTab = 'overview' | 'receive' | 'opname';

interface StockManagementPageProps {
  user: UserAccount;
}

export function StockManagementPage({ user }: StockManagementPageProps) {
  const { products, updateProductUnitPrices } = useCatalog();
  const { suppliers, supplierCompanies } = usePartners();
  const { stockMovements, receiveGoods, submitStockOpname } = useInventory();
  const { activeBranches, getBranchInfo, storeProfile } = useSettings();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [overviewSearch, setOverviewSearch] = useState('');
  const deferredOverviewSearch = useDeferredValue(overviewSearch);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [ledgerBranchFilter, setLedgerBranchFilter] = useState<'ALL' | BranchId>('ALL');

  // Penerimaan Barang state
  const initialProduct = products[0];
  const initialReceiveUnits = initialProduct
    ? getReceiveUnitsForProduct(initialProduct)
    : [];
  const initialPreferredUnit =
    initialReceiveUnits.find((u) => u.isParentUnitRow) ??
    initialReceiveUnits[initialReceiveUnits.length - 1];

  const [rcvBranchIdState, setRcvBranchId] = useState<BranchId>(
    activeBranches[0]?.id ?? 'C1'
  );
  const rcvBranchId = activeBranches.some((b) => b.id === rcvBranchIdState)
    ? rcvBranchIdState
    : activeBranches[0]?.id ?? rcvBranchIdState;
  const [rcvSupplierId, setRcvSupplierId] = useState<string>(
    initialProduct?.supplierId ?? suppliers[0]?.id ?? 'sup-wings'
  );
  const [rcvProductId, setRcvProductId] = useState<string>(
    initialProduct?.id ?? ''
  );
  const [rcvUnitId, setRcvUnitId] = useState<string>(
    initialPreferredUnit?.id ?? 'pcs'
  );
  const [rcvQty, setRcvQty] = useState<string>('2');
  const [rcvPrice, setRcvPrice] = useState<string>(
    initialPreferredUnit && initialPreferredUnit.costPrice > 0
      ? String(initialPreferredUnit.costPrice)
      : ''
  );
  const [rcvNote, setRcvNote] = useState<string>('');
  const [postReceivePriceEditor, setPostReceivePriceEditor] = useState<{
    productId: string;
    warnings: MarginWarningItem[];
  } | null>(null);
  const [priceEditDrafts, setPriceEditDrafts] = useState<Record<string, string>>({});

  // Opname & Saldo Awal state
  const [opnameMode, setOpnameMode] = useState<'opname' | 'saldo_awal'>('opname');
  const [opnameBranchIdState, setOpnameBranchId] = useState<BranchId>(
    activeBranches[0]?.id ?? 'C1'
  );
  const opnameBranchId = activeBranches.some((b) => b.id === opnameBranchIdState)
    ? opnameBranchIdState
    : activeBranches[0]?.id ?? opnameBranchIdState;
  const [opnameSearch, setOpnameSearch] = useState('');
  const deferredOpnameSearch = useDeferredValue(opnameSearch);
  const [opnameMultiValues, setOpnameMultiValues] = useState<
    Record<string, Record<string, string>>
  >({});
  const [opnameReasons, setOpnameReasons] = useState<Record<string, string>>({});

  // Low stock alarm modal & WhatsApp modal
  const [showAlarmModal, setShowAlarmModal] = useState(false);
  const [waPayload, setWaPayload] = useState<{
    recipientName: string;
    companyName: string;
    phoneNumber: string;
    message: string;
  } | null>(null);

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

  // Compute low stock pairs across 3 branches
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
            salesName: sup?.salesName ?? 'Tim Sales',
            whatsapp: sup?.whatsapp || '+62 812-0000-0000',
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

  const filteredOpnameProducts = useMemo(
    () => products.filter((prod) => matchesSearch(prod, deferredOpnameSearch)),
    [products, deferredOpnameSearch]
  );

  // Selected product & ledger for Kartu Stok (stays closed until clicked; stays open if filtered out)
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
  const rcvProduct =
    products.find((p) => p.id === rcvProductId) ?? products[0];
  const receiveUnits = useMemo(
    () => (rcvProduct ? getReceiveUnitsForProduct(rcvProduct) : []),
    [rcvProduct]
  );
  const rcvUnit =
    receiveUnits.find((u) => u.id === rcvUnitId) ??
    receiveUnits.find((u) => u.isParentUnitRow) ??
    receiveUnits[receiveUnits.length - 1] ??
    receiveUnits[0];
  const parsedRcvQty = Math.max(0, Number(rcvQty) || 0);
  const parsedRcvPrice =
    rcvPrice.trim() !== ''
      ? Math.max(0, Number(rcvPrice) || 0)
      : rcvUnit
      ? rcvUnit.costPrice
      : 0;

  const movingAvgPreview = useMemo(() => {
    if (!rcvProduct || !rcvUnit || rcvUnit.conversion <= 0) return null;
    const oldTotalBase = getTotalStockAllBranches(rcvProduct);
    const wasPending = rcvProduct.costStatus === 'pending';
    const oldBaseCost = getBaseCostPerStandardUnit(rcvProduct);
    const incomingBase = roundCostPrecision(parsedRcvQty * rcvUnit.conversion, 4);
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
    if (parsedRcvPrice > 0) {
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
    }

    return {
      wasPending,
      oldDisplayCost: roundCostPrecision(oldBaseCost * displayScale, 4),
      incomingDisplayCost: roundCostPrecision(incomingBaseCost * displayScale, 4),
      newDisplayCost: roundCostPrecision(newBaseCost * displayScale, 4),
      incomingBase,
      unitShort,
      marginWarnings,
    };
  }, [rcvProduct, rcvUnit, parsedRcvQty, parsedRcvPrice]);

  const handleProductChangeForReceive = (prodId: string) => {
    setRcvProductId(prodId);
    setPostReceivePriceEditor(null);
    const p = products.find((item) => item.id === prodId);
    if (p) {
      const rUnits = getReceiveUnitsForProduct(p);
      const preferredUnit =
        rUnits.find((u) => u.isParentUnitRow) ?? rUnits[rUnits.length - 1];
      setRcvUnitId(preferredUnit?.id ?? p.units[0]?.id ?? 'pcs');
      setRcvPrice(
        preferredUnit && preferredUnit.costPrice > 0
          ? String(preferredUnit.costPrice)
          : ''
      );
      setRcvSupplierId(p.supplierId);
    }
  };

  const handleSubmitReceive = () => {
    if (!rcvProduct || !rcvUnit || parsedRcvQty <= 0 || parsedRcvPrice <= 0) {
      showToast(
        'error',
        'Jumlah diterima dan harga beli wajib diisi lebih dari 0.',
        'Input Tidak Valid'
      );
      return;
    }
    const comp = supplierCompanies.find((c) => c.id === rcvSupplierId);
    const sup = suppliers.find((s) => (s.companyId ?? s.id) === rcvSupplierId);
    const supplierDisplayName = comp?.name ?? sup?.companyName ?? 'Supplier';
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
        showToast('error', `Harga jual untuk ${w.unitLabel} harus lebih dari 0.`);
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

  const handleOpnameUnitValueChange = (
    productId: string,
    unitId: string,
    value: string
  ) => {
    setOpnameMultiValues((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] ?? {}),
        [unitId]: value,
      },
    }));
  };

  const handleSubmitOpname = () => {
    const defaultReason =
      opnameMode === 'saldo_awal'
        ? OPNAME_REASONS[0]
        : OPNAME_REASONS[1] ?? OPNAME_REASONS[0];

    const adjustments = products
      .map((prod) => {
        const entry = opnameMultiValues[prod.id];
        if (!entry) return null;
        const hasAnyInput = Object.values(entry).some(
          (val) => val !== undefined && val.trim() !== ''
        );
        if (!hasAnyInput) return null;

        const units = getOpnameUnitsForProduct(prod);
        const actualBaseQty = units.reduce((sum, u) => {
          const qty = Math.max(0, Number(entry[u.id]) || 0);
          return sum + qty * u.conversion;
        }, 0);

        return {
          productId: prod.id,
          actualBaseQty: roundCostPrecision(actualBaseQty, 4),
          reason: opnameReasons[prod.id] ?? defaultReason,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (adjustments.length === 0) {
      showToast(
        'error',
        'Isi minimal satu kolom jumlah fisik sebelum menyimpan.',
        'Belum Ada Input Stok'
      );
      return;
    }

    const branchName = getBranchInfo(opnameBranchId).name;
    const isSaldoAwal = opnameMode === 'saldo_awal';
    openConfirmDialog({
      title: isSaldoAwal
        ? 'Konfirmasi Simpan Saldo Awal Gudang'
        : 'Konfirmasi Posting Stok Opname',
      message: isSaldoAwal
        ? `Catat Saldo Awal Migrasi untuk ${adjustments.length} produk di ${branchName}? Mutasi akan tercatat sebagai SALDO AWAL di Kartu Stok.`
        : `Posting penyesuaian stok fisik untuk ${adjustments.length} produk di ${branchName}? Saldo stok cabang dan Kartu Stok akan langsung diperbarui.`,
      confirmLabel: isSaldoAwal ? 'Ya, Simpan Saldo Awal' : 'Ya, Posting Opname',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: () => {
        const updated = submitStockOpname(
          opnameBranchId,
          adjustments,
          user.fullName,
          opnameMode
        );
        setOpnameMultiValues({});
        showToast(
          'success',
          updated > 0
            ? `${isSaldoAwal ? 'Saldo Awal' : 'Stok Opname'} ${branchName} berhasil disimpan (${updated} produk disesuaikan).`
            : 'Tercatat: tidak ada selisih stok pada input.',
          isSaldoAwal ? 'Saldo Awal Tersimpan' : 'Stok Opname Tersimpan'
        );
      },
    });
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
            Stok, Terima Barang &amp; Opname
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Pantau stok 3 cabang, kartu mutasi stok, penerimaan barang (HPP Moving Average), dan saldo awal / stok opname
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
          <span>Stok 3 Cabang &amp; Kartu Stok</span>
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
        <button
          type="button"
          onClick={() => setSubTab('opname')}
          className={`min-h-[42px] px-4 rounded-lg text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            subTab === 'opname'
              ? 'bg-[#1C342C] text-[#FCFBF8]'
              : 'text-[#435B4D] hover:text-[#1C342C]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Stok Opname &amp; Saldo Awal</span>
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

      {subTab === 'receive' && rcvProduct && rcvUnit && (
        <StockReceiveForm
          products={products}
          supplierCompanies={supplierCompanies}
          receiveUnits={receiveUnits}
          rcvBranchId={rcvBranchId}
          rcvSupplierId={rcvSupplierId}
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
          onUnitChange={(unitId) => {
            setRcvUnitId(unitId);
            const found = receiveUnits.find((u) => u.id === unitId);
            if (found) {
              setRcvPrice(found.costPrice > 0 ? String(found.costPrice) : '');
            }
          }}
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

      {subTab === 'opname' && (
        <StockOpnameSection
          opnameMode={opnameMode}
          opnameBranchId={opnameBranchId}
          opnameSearch={opnameSearch}
          products={filteredOpnameProducts}
          opnameMultiValues={opnameMultiValues}
          opnameReasons={opnameReasons}
          onModeChange={(mode) => {
            setOpnameMode(mode);
            setOpnameMultiValues({});
          }}
          onBranchChange={(branchId) => {
            setOpnameBranchId(branchId);
            setOpnameMultiValues({});
          }}
          onSearchChange={setOpnameSearch}
          onMultiValueChange={handleOpnameUnitValueChange}
          onReasonChange={(prodId, reason) =>
            setOpnameReasons((prev) => ({ ...prev, [prodId]: reason }))
          }
          onSubmitOpname={handleSubmitOpname}
        />
      )}

      {showAlarmModal && (
        <LowStockAlarmModal
          alerts={lowStockAlerts}
          onClose={() => setShowAlarmModal(false)}
          onOrderViaWhatsApp={(alert) =>
            setWaPayload({
              recipientName: alert.salesName,
              companyName: alert.supplierName,
              phoneNumber: alert.whatsapp,
              message: `Halo Pak/Bu ${alert.salesName} (${alert.supplierName}),\n\nDari ${storeProfile.storeName} (${getBranchInfo(alert.branchId).name}).\nStok *${alert.productName}* saat ini menipis (sisa ${alert.stockText}).\n\nMohon info ketersediaan dan jadwal kirim untuk restok minggu ini. Terima kasih.`,
            })
          }
        />
      )}

      {waPayload && (
        <WhatsAppPreviewModal
          recipientName={waPayload.recipientName}
          companyName={waPayload.companyName}
          phoneNumber={waPayload.phoneNumber}
          initialMessage={waPayload.message}
          onClose={() => setWaPayload(null)}
        />
      )}
    </div>
  );
}

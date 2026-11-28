import { useMemo, useState } from 'react';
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
import { StockMovementHistoryCard } from '@/src/components/store-management/stock/StockMovementHistoryCard';
import { StockOpnameSection } from '@/src/components/store-management/stock/StockOpnameSection';
import { StockOverviewTable } from '@/src/components/store-management/stock/StockOverviewTable';
import { StockReceiveForm } from '@/src/components/store-management/stock/StockReceiveForm';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES, getBranchById } from '@/src/data/accounts';
import { OPNAME_REASONS } from '@/src/data/posData';
import type { BranchId, UserAccount } from '@/src/types/auth';
import {
  calculateMovingAverageCost,
  formatMultiUnitStock,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

type SubTab = 'overview' | 'receive' | 'opname';

interface StockManagementPageProps {
  user: UserAccount;
}

export function StockManagementPage({ user }: StockManagementPageProps) {
  const {
    products,
    suppliers,
    stockMovements,
    receiveGoods,
    submitStockOpname,
    openConfirmDialog,
    showToast,
  } = useStore();

  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [overviewSearch, setOverviewSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id ?? ''
  );
  const [ledgerBranchFilter, setLedgerBranchFilter] = useState<'ALL' | BranchId>('ALL');

  // Penerimaan Barang state
  const [rcvBranchId, setRcvBranchId] = useState<BranchId>('C1');
  const [rcvSupplierId, setRcvSupplierId] = useState<string>(
    suppliers[0]?.id ?? 'sup-wings'
  );
  const [rcvProductId, setRcvProductId] = useState<string>(products[0]?.id ?? '');
  const [rcvUnitId, setRcvUnitId] = useState<string>(
    products[0]?.units[products[0].units.length - 1]?.id ?? 'pcs'
  );
  const [rcvQty, setRcvQty] = useState<string>('5');
  const [rcvPrice, setRcvPrice] = useState<string>('');
  const [rcvNote, setRcvNote] = useState<string>('');

  // Opname state
  const [opnameBranchId, setOpnameBranchId] = useState<BranchId>('C1');
  const [opnameSearch, setOpnameSearch] = useState('');
  const [opnameValues, setOpnameValues] = useState<Record<string, string>>({});
  const [opnameReasons, setOpnameReasons] = useState<Record<string, string>>({});

  // Low stock alarm modal & WhatsApp modal
  const [showAlarmModal, setShowAlarmModal] = useState(false);
  const [waPayload, setWaPayload] = useState<{
    recipientName: string;
    companyName: string;
    phoneNumber: string;
    message: string;
  } | null>(null);

  // Compute low stock pairs across 3 branches
  const lowStockAlerts = useMemo(() => {
    const list: LowStockAlertItem[] = [];

    for (const prod of products) {
      const sup = suppliers.find((s) => s.id === prod.supplierId);
      for (const b of BRANCHES) {
        if ((prod.stockByBranch[b.id] ?? 0) <= prod.minStockBase) {
          list.push({
            productId: prod.id,
            productName: prod.name,
            branchId: b.id,
            stockText: formatMultiUnitStock(prod, b.id),
            supplierName: sup?.companyName ?? 'Supplier Utama',
            salesName: sup?.salesName ?? 'Tim Sales',
            whatsapp: sup?.whatsapp ?? '+62 812-0000-0000',
          });
        }
      }
    }
    return list;
  }, [products, suppliers]);

  const filteredOverviewProducts = useMemo(() => {
    const q = overviewSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((prod) => {
      const matchesUnitBarcode = prod.units.some((u) =>
        u.barcode.toLowerCase().includes(q)
      );
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.brand.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q) ||
        prod.barcode.toLowerCase().includes(q) ||
        matchesUnitBarcode
      );
    });
  }, [products, overviewSearch]);

  const filteredOpnameProducts = useMemo(() => {
    const q = opnameSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((prod) => {
      const matchesUnitBarcode = prod.units.some((u) =>
        u.barcode.toLowerCase().includes(q)
      );
      return (
        prod.name.toLowerCase().includes(q) ||
        prod.brand.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q) ||
        prod.barcode.toLowerCase().includes(q) ||
        matchesUnitBarcode
      );
    });
  }, [products, opnameSearch]);

  // Selected product & ledger for Kartu Stok
  const selectedProduct =
    filteredOverviewProducts.find((p) => p.id === selectedProductId) ??
    filteredOverviewProducts[0] ??
    products.find((p) => p.id === selectedProductId) ??
    products[0] ??
    null;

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
  const rcvUnit =
    rcvProduct?.units.find((u) => u.id === rcvUnitId) ?? rcvProduct?.units[0];
  const parsedRcvQty = Math.max(0, Number(rcvQty) || 0);
  const parsedRcvPrice =
    Number(rcvPrice) || (rcvUnit ? rcvUnit.costPrice : 0);

  const movingAvgPreview = useMemo(() => {
    if (!rcvProduct || !rcvUnit) return null;
    const oldTotalBase = getTotalStockAllBranches(rcvProduct);
    const oldBaseCost = rcvProduct.units[0].costPrice;
    const incomingBase = Math.round(parsedRcvQty * rcvUnit.conversion);
    const incomingBaseCost = rcvProduct.isBulk
      ? Math.round(parsedRcvPrice)
      : Math.round(parsedRcvPrice / rcvUnit.conversion);

    const newBaseCost = calculateMovingAverageCost(
      rcvProduct.isBulk ? oldTotalBase / 1000 : oldTotalBase,
      oldBaseCost,
      rcvProduct.isBulk ? incomingBase / 1000 : incomingBase,
      incomingBaseCost
    );

    return {
      oldBaseCost,
      incomingBaseCost,
      newBaseCost,
      incomingBase,
      unitShort: rcvProduct.isBulk ? 'kg' : rcvProduct.units[0].shortLabel,
    };
  }, [rcvProduct, rcvUnit, parsedRcvQty, parsedRcvPrice]);

  const handleProductChangeForReceive = (prodId: string) => {
    setRcvProductId(prodId);
    const p = products.find((item) => item.id === prodId);
    if (p) {
      const preferredUnit = p.units[p.units.length - 1];
      setRcvUnitId(preferredUnit.id);
      setRcvPrice(String(preferredUnit.costPrice));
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
    const sup = suppliers.find((s) => s.id === rcvSupplierId);
    const branchName = getBranchById(rcvBranchId).name;

    openConfirmDialog({
      title: 'Konfirmasi Posting Penerimaan Barang',
      message: `Posting penerimaan ${parsedRcvQty} ${rcvUnit.label} ${rcvProduct.name} dari ${sup?.companyName ?? 'Supplier'} ke ${branchName}? Stok cabang dan HPP Moving Average akan langsung diperbarui.`,
      confirmLabel: 'Ya, Posting Penerimaan',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: () => {
        receiveGoods({
          branchId: rcvBranchId,
          productId: rcvProduct.id,
          supplierName: sup?.companyName ?? 'Supplier',
          unitId: rcvUnit.id,
          qtyInUnit: parsedRcvQty,
          purchasePricePerUnit: parsedRcvPrice,
          actorName: user.fullName,
          note: rcvNote.trim() || undefined,
        });

        showToast(
          'success',
          `Penerimaan ${parsedRcvQty} ${rcvUnit.label} ${rcvProduct.name} ke ${branchName} berhasil dicatat & HPP rata-rata diperbarui.`,
          'Penerimaan Barang Berhasil'
        );
        setRcvNote('');
      },
    });
  };

  const handleSubmitOpname = () => {
    const adjustments = products
      .map((prod) => {
        const raw = opnameValues[prod.id];
        if (raw === undefined || raw.trim() === '') return null;
        const parsed = Number(raw);
        if (Number.isNaN(parsed) || parsed < 0) return null;
        const actualBaseQty = prod.isBulk
          ? Math.round(parsed * 1000)
          : Math.round(parsed);
        return {
          productId: prod.id,
          actualBaseQty,
          reason: opnameReasons[prod.id] ?? OPNAME_REASONS[0],
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (adjustments.length === 0) {
      showToast(
        'error',
        'Isi minimal satu kolom Stok Fisik sebelum menyimpan opname.',
        'Belum Ada Input Opname'
      );
      return;
    }

    const branchName = getBranchById(opnameBranchId).name;
    openConfirmDialog({
      title: 'Konfirmasi Posting Stok Opname',
      message: `Posting penyesuaian stok fisik untuk ${adjustments.length} produk di ${branchName}? Saldo stok cabang dan Kartu Stok akan langsung diperbarui.`,
      confirmLabel: 'Ya, Posting Opname',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: () => {
        const updated = submitStockOpname(
          opnameBranchId,
          adjustments,
          user.fullName
        );
        setOpnameValues({});
        showToast(
          'success',
          updated > 0
            ? `Stok Opname ${branchName} berhasil disimpan (${updated} produk disesuaikan).`
            : 'Stok opname tercatat: tidak ada selisih stok pada input.',
          'Stok Opname Tersimpan'
        );
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header + Alarm Stok Menipis Bell */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Stok, Terima Barang &amp; Opname
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Pantau stok 3 cabang, kartu mutasi stok, penerimaan barang (HPP Moving Average), dan stok opname
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAlarmModal(true)}
          className="min-h-[44px] px-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Bell className="w-4 h-4 text-amber-700" />
          <span>Alarm Stok Menipis</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-700 text-white text-xs font-extrabold tabular-nums">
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
          <span>Stok Opname</span>
        </button>
      </div>

      {subTab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <StockOverviewTable
            products={filteredOverviewProducts}
            selectedProductId={selectedProduct?.id}
            searchQuery={overviewSearch}
            onSearchChange={setOverviewSearch}
            onSelectProduct={setSelectedProductId}
          />

          <StockMovementHistoryCard
            selectedProduct={selectedProduct}
            movements={productMovements}
            ledgerBranchFilter={ledgerBranchFilter}
            onChangeBranchFilter={setLedgerBranchFilter}
          />
        </div>
      )}

      {subTab === 'receive' && rcvProduct && rcvUnit && (
        <StockReceiveForm
          products={products}
          suppliers={suppliers}
          rcvBranchId={rcvBranchId}
          rcvSupplierId={rcvSupplierId}
          rcvProduct={rcvProduct}
          rcvUnit={rcvUnit}
          rcvQty={rcvQty}
          rcvPrice={rcvPrice}
          rcvNote={rcvNote}
          movingAvgPreview={movingAvgPreview}
          onBranchChange={setRcvBranchId}
          onSupplierChange={setRcvSupplierId}
          onProductChange={handleProductChangeForReceive}
          onUnitChange={(unitId) => {
            setRcvUnitId(unitId);
            const found = rcvProduct.units.find((u) => u.id === unitId);
            if (found) setRcvPrice(String(found.costPrice));
          }}
          onQtyChange={setRcvQty}
          onPriceChange={setRcvPrice}
          onNoteChange={setRcvNote}
          onSubmit={handleSubmitReceive}
        />
      )}

      {subTab === 'opname' && (
        <StockOpnameSection
          opnameBranchId={opnameBranchId}
          opnameSearch={opnameSearch}
          products={filteredOpnameProducts}
          opnameValues={opnameValues}
          opnameReasons={opnameReasons}
          onBranchChange={(branchId) => {
            setOpnameBranchId(branchId);
            setOpnameValues({});
          }}
          onSearchChange={setOpnameSearch}
          onValueChange={(prodId, value) =>
            setOpnameValues((prev) => ({ ...prev, [prodId]: value }))
          }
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
              message: `Halo Pak/Bu ${alert.salesName} (${alert.supplierName}),\n\nDari PODOMORO TK (${getBranchById(alert.branchId).name}).\nStok *${alert.productName}* saat ini menipis (sisa ${alert.stockText}).\n\nMohon info ketersediaan dan jadwal kirim untuk restok minggu ini. Terima kasih.`,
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

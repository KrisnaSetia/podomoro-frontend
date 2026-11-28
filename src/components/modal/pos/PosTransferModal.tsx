import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  PackageCheck,
  Send,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { BRANCHES, getBranchById } from '@/src/data/accounts';
import type { BranchId, UserAccount } from '@/src/types/auth';
import { formatMultiUnitStock } from '@/src/utils/posHelpers';

interface PosTransferModalProps {
  activeBranchId: BranchId;
  currentUser: UserAccount;
  onClose: () => void;
}

export function PosTransferModal({
  activeBranchId,
  currentUser,
  onClose,
}: PosTransferModalProps) {
  const {
    products,
    stockTransfers,
    createAndShipTransfer,
    receiveTransfer,
    findActiveUserByPin,
    openConfirmDialog,
    showToast,
  } = useStore();

  const activeBranch = getBranchById(activeBranchId);
  const destinationBranches = useMemo(
    () => BRANCHES.filter((b) => b.id !== activeBranchId),
    [activeBranchId]
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false),
    [products]
  );

  const incomingTransfers = useMemo(
    () =>
      stockTransfers.filter(
        (t) => t.toBranchId === activeBranchId && t.status === 'IN_TRANSIT'
      ),
    [stockTransfers, activeBranchId]
  );

  const recentBranchTransfers = useMemo(
    () =>
      stockTransfers
        .filter(
          (t) =>
            t.fromBranchId === activeBranchId || t.toBranchId === activeBranchId
        )
        .slice(0, 6),
    [stockTransfers, activeBranchId]
  );

  const [activeTab, setActiveTab] = useState<'send' | 'receive'>(() =>
    incomingTransfers.length > 0 ? 'receive' : 'send'
  );

  // Tab 1: Send state
  const [toBranchId, setToBranchId] = useState<BranchId>(
    destinationBranches[0]?.id ?? 'C2'
  );
  const [productId, setProductId] = useState<string>(activeProducts[0]?.id ?? '');
  const selectedProduct = useMemo(
    () => activeProducts.find((p) => p.id === productId) ?? activeProducts[0],
    [activeProducts, productId]
  );
  const [unitId, setUnitId] = useState<string>(
    selectedProduct?.units[selectedProduct.units.length - 1]?.id ??
      selectedProduct?.units[0]?.id ??
      ''
  );
  const [qty, setQty] = useState<string>('1');
  const [note, setNote] = useState<string>('');
  const [sendPin, setSendPin] = useState<string>('');
  const [sendError, setSendError] = useState<string>('');

  // Tab 2: Receive state per transfer ID
  const [receivedQtyMap, setReceivedQtyMap] = useState<Record<string, string>>({});
  const [receivePinMap, setReceivePinMap] = useState<Record<string, string>>({});
  const [receiveErrorMap, setReceiveErrorMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (toBranchId === activeBranchId && destinationBranches[0]) {
      setToBranchId(destinationBranches[0].id);
    }
  }, [activeBranchId, toBranchId, destinationBranches]);

  useEffect(() => {
    if (selectedProduct && !selectedProduct.units.some((u) => u.id === unitId)) {
      setUnitId(
        selectedProduct.units[selectedProduct.units.length - 1]?.id ??
          selectedProduct.units[0]?.id ??
          ''
      );
    }
  }, [selectedProduct, unitId]);

  const selectedUnit =
    selectedProduct?.units.find((u) => u.id === unitId) ??
    selectedProduct?.units[0];
  const baseUnitLabel = selectedProduct
    ? selectedProduct.isBulk
      ? 'g'
      : selectedProduct.units[0]?.shortLabel ?? 'pcs'
    : 'pcs';
  const parsedSendQty = Number(qty);
  const totalBaseToSend =
    selectedUnit && Number.isFinite(parsedSendQty) && parsedSendQty > 0
      ? Math.round(parsedSendQty * selectedUnit.conversion)
      : 0;
  const availableSourceBase = selectedProduct
    ? selectedProduct.stockByBranch[activeBranchId] ?? 0
    : 0;
  const exceedsSourceStock =
    totalBaseToSend > 0 && totalBaseToSend > availableSourceBase;

  const handleRequestSend = (e: React.FormEvent) => {
    e.preventDefault();
    setSendError('');

    if (!selectedProduct || !selectedUnit) {
      setSendError('Pilih barang dan satuan yang valid.');
      return;
    }
    if (!Number.isFinite(parsedSendQty) || parsedSendQty <= 0) {
      setSendError('Jumlah kirim harus lebih dari 0.');
      return;
    }
    if (exceedsSourceStock) {
      setSendError(
        `Stok ${selectedProduct.name} di ${activeBranch.name} tidak mencukupi untuk dikirim.`
      );
      return;
    }

    const staff = findActiveUserByPin(sendPin, activeBranchId, currentUser);
    if (!staff) {
      setSendError('PIN petugas tidak valid atau akun sedang nonaktif.');
      return;
    }

    const destBranch = getBranchById(toBranchId);

    openConfirmDialog({
      title: 'Konfirmasi Kirim Stok Cabang',
      message: `Kirim ${parsedSendQty} ${selectedUnit.label} ${selectedProduct.name} dari ${activeBranch.name} ke ${destBranch.name}? Stok cabang asal akan langsung dikurangi dan berstatus Dalam Perjalanan.`,
      confirmLabel: 'Ya, Kirim Sekarang',
      cancelLabel: 'Batal',
      tone: 'primary',
      onConfirm: () => {
        const res = createAndShipTransfer({
          fromBranchId: activeBranchId,
          toBranchId,
          productId: selectedProduct.id,
          unitId: selectedUnit.id,
          qty: parsedSendQty,
          requestedBy: staff.fullName,
          loggedInActorName: currentUser.fullName,
          note: note.trim() || undefined,
        });

        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal memproses transfer stok.', 'Transfer Ditolak');
          return;
        }

        setQty('1');
        setNote('');
        setSendPin('');
        showToast(
          'success',
          `${parsedSendQty} ${selectedUnit.label} ${selectedProduct.name} dikirim ke ${destBranch.name} (${res.transfer?.transferCode}).`,
          'Stok Berhasil Dikirim'
        );
      },
    });
  };

  const handleRequestReceive = (transferId: string) => {
    const trf = incomingTransfers.find((t) => t.id === transferId);
    if (!trf) return;

    setReceiveErrorMap((prev) => ({ ...prev, [transferId]: '' }));

    const rawQty = receivedQtyMap[transferId] ?? String(trf.qty);
    const parsedReceived = Number(rawQty);
    if (!Number.isFinite(parsedReceived) || parsedReceived < 0) {
      setReceiveErrorMap((prev) => ({
        ...prev,
        [transferId]: 'Jumlah fisik diterima tidak valid.',
      }));
      return;
    }
    if (parsedReceived > trf.qty) {
      setReceiveErrorMap((prev) => ({
        ...prev,
        [transferId]: `Jumlah diterima tidak boleh melebihi jumlah kirim (${trf.qty} ${trf.unitLabel}).`,
      }));
      return;
    }

    const pin = receivePinMap[transferId] ?? '';
    const staff = findActiveUserByPin(pin, activeBranchId, currentUser);
    if (!staff) {
      setReceiveErrorMap((prev) => ({
        ...prev,
        [transferId]: 'PIN petugas tidak valid atau akun sedang nonaktif.',
      }));
      return;
    }

    const shortage = Number((trf.qty - parsedReceived).toFixed(2));
    const originBranch = getBranchById(trf.fromBranchId);

    openConfirmDialog({
      title: 'Konfirmasi Terima Kiriman Stok',
      message:
        shortage > 0
          ? `Catat penerimaan ${parsedReceived} ${trf.unitLabel} dari ${trf.qty} ${trf.unitLabel} ${trf.productName} (${originBranch.shortCode})? Selisih kurang ${shortage} ${trf.unitLabel} akan otomatis masuk ke Daftar Tinjauan Admin.`
          : `Konfirmasi terima ${parsedReceived} ${trf.unitLabel} ${trf.productName} dari ${originBranch.name}? Stok ${activeBranch.name} akan otomatis bertambah.`,
      confirmLabel: 'Ya, Terima Barang',
      cancelLabel: 'Batal',
      tone: shortage > 0 ? 'danger' : 'primary',
      onConfirm: () => {
        const res = receiveTransfer(
          trf.id,
          staff.fullName,
          parsedReceived,
          currentUser.fullName
        );
        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal mencatat penerimaan.', 'Penerimaan Gagal');
          return;
        }
        setReceivePinMap((prev) => ({ ...prev, [transferId]: '' }));
        if (res.shortageQty && res.shortageQty > 0) {
          showToast(
            'success',
            `Diterima ${parsedReceived} ${trf.unitLabel} ${trf.productName}. Selisih kurang ${res.shortageQty} ${trf.unitLabel} telah dicatat ke Daftar Tinjauan Admin.`,
            'Kiriman Diterima dengan Selisih'
          );
        } else {
          showToast(
            'success',
            `${parsedReceived} ${trf.unitLabel} ${trf.productName} berhasil masuk ke stok ${activeBranch.name}.`,
            'Kiriman Berhasil Diterima'
          );
        }
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-transfer-modal-title"
    >
      <div className="w-full max-w-[780px] max-h-[90vh] bg-[#FCFBF8] border border-[#DFE5DC] rounded-2xl shadow-[0_24px_56px_-16px_rgba(28,52,44,0.3)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="pos-transfer-modal-title"
                className="text-lg font-bold text-[#1C342C] truncate"
              >
                Transfer Stok Cabang — {activeBranch.name}
              </h2>
              <p className="text-xs text-[#6F866C]">
                Kirim barang ke cabang lain atau terima kiriman masuk langsung dari kasir
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal transfer stok"
            className="w-11 h-11 rounded-xl border border-[#DFE5DC] hover:bg-[#F6F5F0] text-[#435B4D] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-4 pb-3 border-b border-[#DFE5DC] bg-[#F6F5F0]/70 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('send')}
            className={`min-h-[44px] flex-1 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'send'
                ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                : 'bg-[#FCFBF8] text-[#435B4D] border border-[#DFE5DC] hover:bg-[#EAF3E7]'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Kirim Barang ke Cabang Lain</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('receive')}
            className={`min-h-[44px] flex-1 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'receive'
                ? 'bg-[#1C342C] text-[#FCFBF8] shadow-sm'
                : 'bg-[#FCFBF8] text-[#435B4D] border border-[#DFE5DC] hover:bg-[#EAF3E7]'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>Terima Kiriman Masuk</span>
            {incomingTransfers.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-xs font-extrabold tabular-nums">
                {incomingTransfers.length}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'send' ? (
            <form onSubmit={handleRequestSend} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    Cabang Asal (Aktif)
                  </label>
                  <div className="min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#EFEFE8] text-sm font-bold text-[#1C342C] flex items-center">
                    {activeBranch.name}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    Cabang Tujuan
                  </label>
                  <select
                    value={toBranchId}
                    onChange={(e) => setToBranchId(e.target.value as BranchId)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                  >
                    {destinationBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                  Pilih Barang
                </label>
                <select
                  value={selectedProduct?.id ?? ''}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Stok {activeBranch.shortCode}:{' '}
                      {formatMultiUnitStock(p, activeBranchId)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    Satuan Kirim
                  </label>
                  <select
                    value={selectedUnit?.id ?? ''}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                  >
                    {(selectedProduct?.units ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label} (isi {u.conversion.toLocaleString('id-ID')}{' '}
                        {baseUnitLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    Jumlah Kirim ({selectedUnit?.label ?? ''})
                  </label>
                  <input
                    type="number"
                    min="0.25"
                    step="any"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                  />
                </div>
              </div>

              {selectedProduct && selectedUnit && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    exceedsSourceStock
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-[#EAF3E7]/70 border-[#A9CD9E] text-[#1C342C]'
                  }`}
                >
                  <span>
                    Stok tersedia di {activeBranch.shortCode}:{' '}
                    <strong className="tabular-nums">
                      {formatMultiUnitStock(selectedProduct, activeBranchId)}
                    </strong>
                  </span>
                  <span className="tabular-nums font-bold">
                    Dikirim: {totalBaseToSend.toLocaleString('id-ID')}{' '}
                    {baseUnitLabel}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    Catatan Pengiriman (Opsional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: Titip mobil boks sore"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#435B4D] uppercase tracking-wide mb-1.5">
                    PIN Petugas Pengirim (4–6 Digit)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={sendPin}
                      onChange={(e) =>
                        setSendPin(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="Masukkan PIN kasir / admin"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-bold tracking-[0.2em] text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                    />
                  </div>
                </div>
              </div>

              {sendError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{sendError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Truck className="w-4 h-4" />
                <span>Kirim Barang Sekarang (Status Dalam Perjalanan)</span>
              </button>
            </form>
          ) : (
            <div className="space-y-3.5">
              {incomingTransfers.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#DFE5DC] bg-[#F6F5F0]/60">
                  <CheckCircle2 className="w-10 h-10 text-[#506F57] mx-auto mb-2.5" />
                  <p className="text-sm font-bold text-[#1C342C]">
                    Tidak Ada Kiriman Masuk yang Tertunda
                  </p>
                  <p className="text-xs text-[#6F866C] mt-1">
                    Semua kiriman untuk {activeBranch.name} sudah diterima atau belum ada pengiriman baru.
                  </p>
                </div>
              ) : (
                incomingTransfers.map((trf) => {
                  const origin = getBranchById(trf.fromBranchId);
                  const rawReceived = receivedQtyMap[trf.id] ?? String(trf.qty);
                  const parsedRec = Number(rawReceived);
                  const shortage =
                    Number.isFinite(parsedRec) && parsedRec >= 0 && parsedRec < trf.qty
                      ? Number((trf.qty - parsedRec).toFixed(2))
                      : 0;
                  const rowError = receiveErrorMap[trf.id];

                  return (
                    <div
                      key={trf.id}
                      className="rounded-2xl border border-[#A9CD9E] bg-[#FCFBF8] p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-[#506F57] tabular-nums">
                              {trf.transferCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                              Dalam Perjalanan
                            </span>
                            <span className="text-xs text-[#6F866C] tabular-nums">
                              {trf.createdAt}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[#1C342C] mt-1">
                            {trf.productName}
                          </h3>
                          <p className="text-xs text-[#435B4D] mt-0.5 inline-flex items-center gap-1.5 flex-wrap">
                            <span>Dari {origin.name}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#6F866C]" />
                            <span className="font-bold text-[#1C342C]">
                              Dikirim: {trf.qty} {trf.unitLabel}
                            </span>
                            <span className="text-[#6F866C]">
                              • Pengirim: {trf.requestedBy}
                            </span>
                          </p>
                          {trf.note && (
                            <p className="text-xs text-[#6F866C] italic mt-1">
                              Catatan: “{trf.note}”
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#EFEFE8] items-end">
                        <div>
                          <label className="block text-[11px] font-bold text-[#435B4D] uppercase tracking-wide mb-1">
                            Jumlah Fisik Diterima ({trf.unitLabel})
                          </label>
                          <input
                            type="number"
                            min="0"
                            max={trf.qty}
                            step="any"
                            value={rawReceived}
                            onChange={(e) =>
                              setReceivedQtyMap((prev) => ({
                                ...prev,
                                [trf.id]: e.target.value,
                              }))
                            }
                            className="w-full min-h-[44px] px-3 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] text-sm font-bold text-[#1C342C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#435B4D] uppercase tracking-wide mb-1">
                            PIN Petugas Penerima
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={receivePinMap[trf.id] ?? ''}
                            onChange={(e) =>
                              setReceivePinMap((prev) => ({
                                ...prev,
                                [trf.id]: e.target.value.replace(/\D/g, ''),
                              }))
                            }
                            placeholder="PIN 4–6 digit"
                            className="w-full min-h-[44px] px-3 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] text-sm font-bold tracking-[0.2em] text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#506F57]"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRequestReceive(trf.id)}
                          className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>Terima Barang</span>
                        </button>
                      </div>

                      {shortage > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                          <span>
                            Selisih kurang {shortage} {trf.unitLabel} — sistem akan otomatis melaporkannya ke Daftar Tinjauan Admin.
                          </span>
                        </div>
                      )}

                      {rowError && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                          {rowError}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Compact Recent Branch Activity */}
          {recentBranchTransfers.length > 0 && (
            <div className="pt-3 border-t border-[#DFE5DC]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#6F866C] mb-2.5">
                Aktivitas Transfer Terakhir ({activeBranch.shortCode})
              </p>
              <div className="space-y-1.5">
                {recentBranchTransfers.map((trf) => {
                  const isIncoming = trf.toBranchId === activeBranchId;
                  const hasShortage =
                    trf.status === 'RECEIVED' &&
                    trf.receivedQty !== undefined &&
                    trf.receivedQty < trf.qty;
                  return (
                    <div
                      key={trf.id}
                      className="px-3.5 py-2.5 rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#1C342C]">
                          {trf.productName}
                        </span>
                        <span className="text-[#6F866C] ml-2 tabular-nums">
                          {isIncoming
                            ? `Masuk dari ${trf.fromBranchId}`
                            : `Kirim ke ${trf.toBranchId}`}{' '}
                          • {trf.qty} {trf.unitLabel}
                          {hasShortage ? ` (diterima ${trf.receivedQty})` : ''}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          trf.status === 'RECEIVED'
                            ? hasShortage
                              ? 'bg-red-50 border border-red-200 text-red-700'
                              : 'bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C]'
                            : 'bg-sky-50 border border-sky-200 text-sky-900'
                        }`}
                      >
                        {trf.status === 'RECEIVED'
                          ? hasShortage
                            ? 'Selisih Barang'
                            : 'Selesai Diterima'
                          : 'Dalam Pengiriman'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

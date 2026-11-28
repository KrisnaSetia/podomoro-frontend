import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Printer,
  ScanBarcode,
  Settings,
  X,
  XCircle,
} from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import { getBranchById } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';
import type { ReceiptPaperSize } from '@/src/types/pos';
import { findProductAndUnitByBarcode } from '@/src/utils/posHelpers';

interface PosDeviceSettingsModalProps {
  activeBranchId: BranchId;
  onClose: () => void;
}

export function PosDeviceSettingsModal({
  activeBranchId,
  onClose,
}: PosDeviceSettingsModalProps) {
  const {
    products,
    branchSettings,
    updateBranchDeviceSettings,
    showToast,
  } = useStore();

  const branch = getBranchById(activeBranchId);
  const settings = branchSettings[activeBranchId] ?? {
    receiptPaperSize: '58mm' as ReceiptPaperSize,
    printerConnected: true,
    scannerConnected: true,
  };

  const [testBarcode, setTestBarcode] = useState('');
  const [scanTestResult, setScanTestResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const handleTogglePrinter = () => {
    const next = !settings.printerConnected;
    updateBranchDeviceSettings(activeBranchId, { printerConnected: next });
    showToast(
      next ? 'success' : 'error',
      next
        ? `Printer thermal ${branch.shortCode} berhasil dihubungkan.`
        : `Koneksi printer thermal ${branch.shortCode} terputus.`
    );
  };

  const handlePaperSizeChange = (size: ReceiptPaperSize) => {
    updateBranchDeviceSettings(activeBranchId, { receiptPaperSize: size });
    showToast(
      'success',
      `Ukuran kertas struk ${branch.name} diubah ke ${size === '58mm' ? '58 mm' : '80 mm'}.`
    );
  };

  const handleTestPrint = () => {
    if (!settings.printerConnected) {
      showToast(
        'error',
        'Gagal tes cetak: Printer thermal sedang terputus. Hubungkan printer terlebih dahulu.'
      );
      return;
    }
    showToast(
      'success',
      `Tes cetak struk (${settings.receiptPaperSize}) berhasil dikirim ke printer ${branch.name}.`
    );
  };

  const handleToggleScanner = () => {
    const next = !settings.scannerConnected;
    updateBranchDeviceSettings(activeBranchId, { scannerConnected: next });
    showToast(
      next ? 'success' : 'error',
      next
        ? `Barcode scanner ${branch.shortCode} berhasil terhubung.`
        : `Barcode scanner ${branch.shortCode} belum terhubung.`
    );
  };

  const handleTestScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = testBarcode.trim();
    if (!settings.scannerConnected) {
      const msg = 'Barcode scanner belum terhubung. Hubungkan scanner terlebih dahulu.';
      setScanTestResult({ ok: false, text: msg });
      showToast('error', msg);
      return;
    }
    if (!cleaned) {
      const msg = 'Masukkan atau scan kode barcode pada kotak tes.';
      setScanTestResult({ ok: false, text: msg });
      showToast('error', msg);
      return;
    }

    const match = findProductAndUnitByBarcode(products, cleaned);
    if (match) {
      const variantLabel = match.variant ? ` [${match.variant.variantName}]` : '';
      const msg = `Terbaca: ${match.product.name}${variantLabel} — Satuan ${match.unit.label} (${cleaned})`;
      setScanTestResult({ ok: true, text: msg });
      showToast(
        'success',
        `Tes scan berhasil: ${match.product.name}${variantLabel} (${match.unit.label}).`
      );
    } else {
      const msg = `Kode "${cleaned}" terbaca oleh scanner, namun belum terdaftar di katalog produk.`;
      setScanTestResult({ ok: true, text: msg });
      showToast('success', `Scanner aktif dan membaca kode "${cleaned}".`);
    }
    setTestBarcode('');
  };

  const sampleBarcode =
    products[0]?.variants?.[0]?.barcode ||
    products[0]?.barcode ||
    products[0]?.units[0]?.barcode ||
    '8996001301012';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-device-settings-title"
    >
      <div className="w-full max-w-[540px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.32)] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="pos-device-settings-title"
                className="text-lg font-bold text-[#1C342C]"
              >
                Pengaturan Perangkat Kasir
              </h2>
              <p className="text-xs text-[#526B65]">{branch.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan perangkat"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[74vh] overflow-y-auto">
          {/* 1. Status & Pengaturan Printer */}
          <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] text-[#506F57] flex items-center justify-center shrink-0">
                  <Printer className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1C342C]">
                    Printer Struk Thermal
                  </h3>
                  <p className="text-xs text-[#526B65]">
                    Status koneksi dan lebar kertas struk kasir
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleTogglePrinter}
                title="Klik untuk ubah simulasi status koneksi printer"
                className={`min-h-[36px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  settings.printerConnected
                    ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                    : 'bg-red-50 border-red-300 text-red-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    settings.printerConnected ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                />
                <span>{settings.printerConnected ? 'Terhubung' : 'Terputus'}</span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#435B4D]">
                Ukuran Kertas Struk
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {(['58mm', '80mm'] as ReceiptPaperSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handlePaperSizeChange(size)}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                      settings.receiptPaperSize === size
                        ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                        : 'bg-[#FCFBF8] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
                    }`}
                  >
                    {size === '58mm' ? '58 mm (Standar Warung)' : '80 mm (Lebar)'}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestPrint}
              className="w-full min-h-[46px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#506F57]" />
              <span>Tes Cetak Struk</span>
            </button>
          </section>

          {/* 2. Status & Pengaturan Barcode Scanner */}
          <section className="rounded-2xl bg-[#F6F5F0] border border-[#DFE5DC] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] text-[#506F57] flex items-center justify-center shrink-0">
                  <ScanBarcode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1C342C]">
                    Barcode Scanner
                  </h3>
                  <p className="text-xs text-[#526B65]">
                    Status perangkat pemindai USB / Bluetooth
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleScanner}
                title="Klik untuk ubah simulasi status koneksi barcode scanner"
                className={`min-h-[36px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  settings.scannerConnected
                    ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                    : 'bg-[#ECEEE9] border-[#D0D7D1] text-[#526B65]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    settings.scannerConnected ? 'bg-emerald-600' : 'bg-[#8A9A92]'
                  }`}
                />
                <span>
                  {settings.scannerConnected ? 'Terhubung' : 'Belum Terhubung'}
                </span>
              </button>
            </div>

            <form onSubmit={handleTestScanSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pos-test-barcode-input"
                  className="text-xs font-bold text-[#435B4D]"
                >
                  Kotak Tes Scan Barcode
                </label>
                <button
                  type="button"
                  onClick={() => setTestBarcode(sampleBarcode)}
                  className="text-[11px] font-bold text-[#506F57] hover:underline cursor-pointer"
                >
                  Isi Contoh Barcode
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="pos-test-barcode-input"
                  type="text"
                  value={testBarcode}
                  onChange={(e) => setTestBarcode(e.target.value)}
                  placeholder="Arahkan scanner ke kotak ini lalu scan..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm font-mono text-[#1C342C] placeholder:font-sans placeholder:text-[#6F866C]/75 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-bold cursor-pointer whitespace-nowrap"
                >
                  Uji Scan
                </button>
              </div>

              {scanTestResult && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 ${
                    scanTestResult.ok
                      ? 'bg-[#EAF3E7] border-[#A9CD9E] text-[#1C342C]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {scanTestResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-[#506F57] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>{scanTestResult.text}</span>
                </div>
              )}
            </form>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-6 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}

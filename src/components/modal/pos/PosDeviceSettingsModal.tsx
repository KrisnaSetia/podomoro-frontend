import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Printer,
  ScanBarcode,
  Settings,
  XCircle,
} from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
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
  const { products } = useCatalog();
  const { branchSettings, updateBranchDeviceSettings, getBranchInfo } =
    useSettings();
  const { showToast } = useUiFeedback();

  const branch = getBranchInfo(activeBranchId);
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

  const handleTogglePrinter = async () => {
    const next = !settings.printerConnected;
    if (!await updateBranchDeviceSettings(activeBranchId, { printerConnected: next })) return;
    showToast(
      next ? 'success' : 'error',
      next
        ? `Printer thermal ${branch.shortCode} berhasil dihubungkan.`
        : `Koneksi printer thermal ${branch.shortCode} terputus.`
    );
  };

  const handlePaperSizeChange = async (size: ReceiptPaperSize) => {
    if (!await updateBranchDeviceSettings(activeBranchId, { receiptPaperSize: size })) return;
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

  const handleToggleScanner = async () => {
    const next = !settings.scannerConnected;
    if (!await updateBranchDeviceSettings(activeBranchId, { scannerConnected: next })) return;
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
      const msg =
        'Barcode scanner belum terhubung. Hubungkan scanner terlebih dahulu.';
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
    <ModalShell
      title="Pengaturan Perangkat Kasir"
      subtitle={branch.name}
      icon={<Settings className="w-5 h-5" aria-hidden="true" />}
      size="lg"
      onClose={onClose}
      bodyClassName="space-y-4"
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto h-11 px-7 rounded-full bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      }
    >
      {/* 1. Status & Pengaturan Printer */}
      <section className="rounded-2xl bg-[#F6F5F0]/80 border border-[#ECEFE9] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] text-[#506F57] flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#1C342C] truncate">
                Printer Struk Thermal
              </h3>
              <p className="text-xs text-[#526B65]">
                Status koneksi &amp; lebar kertas struk kasir
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTogglePrinter}
            title="Klik untuk ubah simulasi status koneksi printer"
            className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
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
          <div className="p-1 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] grid grid-cols-2 gap-1">
            {(['58mm', '80mm'] as ReceiptPaperSize[]).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => handlePaperSizeChange(size)}
                className={`h-10 px-3 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer truncate ${
                  settings.receiptPaperSize === size
                    ? 'bg-[#1C342C] text-[#FCFBF8]'
                    : 'text-[#435B4D] hover:bg-[#EAF3E7]/70'
                }`}
              >
                {size === '58mm' ? '58 mm (Standar)' : '80 mm (Lebar)'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleTestPrint}
          className="w-full h-11 px-4 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 text-[#506F57]" aria-hidden="true" />
          <span>Tes Cetak Struk</span>
        </button>
      </section>

      {/* 2. Status & Pengaturan Barcode Scanner */}
      <section className="rounded-2xl bg-[#F6F5F0]/80 border border-[#ECEFE9] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] text-[#506F57] flex items-center justify-center shrink-0">
              <ScanBarcode className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#1C342C] truncate">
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
            className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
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
          <div className="flex flex-wrap items-center justify-between gap-2">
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
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="pos-test-barcode-input"
              type="text"
              value={testBarcode}
              onChange={(e) => setTestBarcode(e.target.value)}
              placeholder="Arahkan scanner ke kotak ini lalu scan..."
              className="flex-1 min-w-0 h-11 px-4 rounded-full border border-[#D4DDD1] bg-[#FCFBF8] text-xs sm:text-sm font-mono text-[#1C342C] placeholder:font-sans placeholder:text-[#6F866C]/75 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
            />
            <button
              type="submit"
              className="h-11 px-5 rounded-full bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              Uji Scan
            </button>
          </div>

          {scanTestResult && (
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 ${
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
    </ModalShell>
  );
}

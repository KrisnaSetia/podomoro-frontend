import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Plug,
  Printer,
  ScanBarcode,
  Settings,
  Unplug,
  XCircle,
} from 'lucide-react';
import { ModalShell } from '@/src/components/ModalShell';
import { useCatalog } from '@/src/context/CatalogContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import {
  connectSerialPrinter,
  disconnectSerialPrinter,
  printTestReceipt,
  usePosHardware,
} from '@/src/services/posHardwareService';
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
  const {
    branchSettings,
    storeProfile,
    updateBranchDeviceSettings,
    getBranchInfo,
  } = useSettings();
  const { showToast } = useUiFeedback();
  const {
    isSerialSupported,
    printerConnected,
    printerLabel,
    printerBusy,
    scannerActive,
    lastScannedAt,
  } = usePosHardware();

  const branch = getBranchInfo(activeBranchId);
  const paperSize: ReceiptPaperSize =
    branchSettings[activeBranchId]?.receiptPaperSize ?? '58mm';

  const [testBarcode, setTestBarcode] = useState('');
  const [scanTestResult, setScanTestResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const handleConnectPrinter = async () => {
    try {
      await connectSerialPrinter();
      showToast(
        'success',
        `Printer thermal ${branch.shortCode} berhasil dihubungkan via USB / Serial.`
      );
    } catch (e) {
      showToast(
        'error',
        e instanceof Error ? e.message : 'Gagal menghubungkan printer.'
      );
    }
  };

  const handleDisconnectPrinter = async () => {
    await disconnectSerialPrinter();
    showToast(
      'info',
      `Koneksi printer thermal ${branch.shortCode} diputuskan.`
    );
  };

  const handlePaperSizeChange = async (size: ReceiptPaperSize) => {
    if (
      !(await updateBranchDeviceSettings(activeBranchId, {
        receiptPaperSize: size,
      }))
    ) {
      return;
    }
    showToast(
      'success',
      `Ukuran kertas struk ${branch.name} diubah ke ${size === '58mm' ? '58 mm' : '80 mm'}.`
    );
  };

  const handleTestPrint = async () => {
    if (!printerConnected) {
      showToast(
        'error',
        'Gagal tes cetak: Printer thermal belum terhubung. Hubungkan printer USB / Serial terlebih dahulu.'
      );
      return;
    }
    try {
      await printTestReceipt({
        storeName: storeProfile.storeName,
        branchName: branch.name,
        paperSize,
      });
      showToast(
        'success',
        `Tes cetak struk (${paperSize}) berhasil dikirim ke printer ${branch.name}.`
      );
    } catch (e) {
      showToast(
        'error',
        e instanceof Error ? e.message : 'Gagal mengirim tes cetak ke printer.'
      );
    }
  };

  const handleTestScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = testBarcode.trim();
    if (!cleaned) {
      const msg = 'Arahkan barcode scanner ke kotak tes lalu scan barcode.';
      setScanTestResult({ ok: false, text: msg });
      showToast('error', msg);
      return;
    }

    const match = findProductAndUnitByBarcode(products, cleaned);
    if (match) {
      const variantLabel = match.variant
        ? ` [${match.variant.variantName}]`
        : '';
      const msg = `Terbaca: ${match.product.name}${variantLabel} — Satuan ${match.unit.label} (${cleaned})`;
      setScanTestResult({ ok: true, text: msg });
      showToast(
        'success',
        `Tes scan berhasil: ${match.product.name}${variantLabel} (${match.unit.label}).`
      );
    } else {
      const msg = `Kode "${cleaned}" terbaca, namun belum terdaftar di katalog produk.`;
      setScanTestResult({ ok: true, text: msg });
      showToast('success', `Kode "${cleaned}" terbaca.`);
    }
    setTestBarcode('');
  };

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
      {/* 1. Status & Pengaturan Printer (Web Serial) */}
      <section className="rounded-2xl bg-[#F6F5F0]/80 border border-[#ECEFE9] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] text-[#506F57] flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#1C342C] truncate">
                Printer Struk Thermal (USB / Serial)
              </h3>
              <p className="text-xs text-[#526B65]">
                {printerConnected && printerLabel
                  ? printerLabel
                  : 'Koneksi fisik langsung via Web Serial'}
              </p>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 select-none shrink-0 ${
              printerConnected
                ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                : 'bg-[#ECEEE9] border-[#D0D7D1] text-[#526B65]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                printerConnected ? 'bg-emerald-600' : 'bg-[#8A9A92]'
              }`}
            />
            <span>{printerConnected ? 'Terhubung' : 'Belum Terhubung'}</span>
          </div>
        </div>

        {!isSerialSupported ? (
          <p className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
            Browser ini tidak mendukung Web Serial. Gunakan Google Chrome atau Microsoft Edge untuk menghubungkan printer thermal USB / Serial.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {printerConnected ? (
              <button
                type="button"
                disabled={printerBusy}
                onClick={() => void handleDisconnectPrinter()}
                className="h-10 px-4 rounded-full border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Putuskan Koneksi</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={printerBusy}
                onClick={() => void handleConnectPrinter()}
                className="h-10 px-4 rounded-full bg-[#1C342C] hover:bg-[#27443A] disabled:opacity-50 text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plug className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {printerBusy
                    ? 'Menghubungkan…'
                    : 'Hubungkan Printer (USB / Serial)'}
                </span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#435B4D]">
            Ukuran Kertas Struk
          </p>
          <div className="p-1 rounded-full bg-[#FCFBF8] border border-[#DFE5DC] grid grid-cols-2 gap-1">
            {(['58mm', '80mm'] as ReceiptPaperSize[]).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => void handlePaperSizeChange(size)}
                className={`h-10 px-3 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer truncate ${
                  paperSize === size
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
          disabled={!printerConnected || printerBusy}
          onClick={() => void handleTestPrint()}
          className="w-full h-11 px-4 rounded-full border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] disabled:bg-[#ECEEE9] disabled:border-[#D6DDD7] disabled:text-[#6F866C] disabled:cursor-not-allowed text-[#1C342C] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{printerBusy ? 'Mencetak…' : 'Tes Cetak Struk'}</span>
        </button>
      </section>

      {/* 2. Status & Pengaturan Barcode Scanner (HID Keyboard) */}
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
                {scannerActive && lastScannedAt
                  ? `Terdeteksi aktif · Scan terakhir ${lastScannedAt}`
                  : 'Status otomatis berubah ke Aktif saat scanner memindai barcode'}
              </p>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 select-none shrink-0 ${
              scannerActive
                ? 'bg-[#EAF3E7] border-[#84AF78] text-[#1C342C]'
                : 'bg-[#ECEEE9] border-[#D0D7D1] text-[#526B65]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                scannerActive ? 'bg-emerald-600' : 'bg-[#8A9A92]'
              }`}
            />
            <span>{scannerActive ? 'Aktif' : 'Belum Terhubung'}</span>
          </div>
        </div>

        <form onSubmit={handleTestScanSubmit} className="space-y-2.5">
          <label
            htmlFor="pos-test-barcode-input"
            className="block text-xs font-bold text-[#435B4D]"
          >
            Kotak Tes Scan Barcode
          </label>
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

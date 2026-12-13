import { AlertTriangle, MessageCircle, X } from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';

export interface LowStockAlertItem {
  productId: string;
  productName: string;
  branchId: BranchId;
  stockText: string;
  supplierName: string;
  salesName: string;
  whatsapp: string;
}

interface LowStockAlarmModalProps {
  alerts: LowStockAlertItem[];
  onClose: () => void;
  onOrderViaWhatsApp: (alert: LowStockAlertItem) => void;
}

export function LowStockAlarmModal({
  alerts,
  onClose,
  onOrderViaWhatsApp,
}: LowStockAlarmModalProps) {
  const { getBranchInfo } = useSettings();

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[640px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1C342C]">
                Alarm Stok Menipis ({alerts.length})
              </h2>
              <p className="text-xs text-[#526B65]">
                Kirim pesanan restok langsung ke WhatsApp sales supplier terkait
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-2.5">
          {alerts.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#526B65]">
              Semua stok cabang berada di atas batas minimum.
            </p>
          ) : (
            alerts.map((alert) => (
              <div
                key={`${alert.branchId}-${alert.productId}`}
                className="p-4 rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#1C342C] text-[#FCFBF8] text-[11px] font-bold">
                      {alert.branchId}
                    </span>
                    <p className="text-sm font-bold text-[#1C342C] truncate">
                      {alert.productName}
                    </p>
                  </div>
                  <p className="text-xs text-amber-800 font-semibold mt-1">
                    Sisa stok: {alert.stockText} · {getBranchInfo(alert.branchId).name}
                  </p>
                  <p className="text-[11px] text-[#6F866C]">
                    Sales: {alert.salesName} ({alert.supplierName})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOrderViaWhatsApp(alert)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Pesan via WhatsApp</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

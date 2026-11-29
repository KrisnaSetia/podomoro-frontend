import { Building2, ChevronRight, MapPin, X } from 'lucide-react';
import { BRANCHES } from '@/src/data/accounts';
import type { BranchId } from '@/src/types/auth';

interface BranchSelectorModalProps {
  defaultBranchId?: BranchId | null;
  currentBranchId?: BranchId;
  onSelectBranch: (branchId: BranchId) => void;
  onClose: () => void;
}

export function BranchSelectorModal({
  defaultBranchId,
  currentBranchId,
  onSelectBranch,
  onClose,
}: BranchSelectorModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="branch-selector-title"
    >
      <div className="w-full max-w-[520px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="branch-selector-title"
                className="text-lg font-bold text-[#1C342C]"
              >
                Pilih Cabang Operasional Kasir
              </h2>
              <p className="text-xs text-[#526B65]">
                Stok, riwayat nota, transfer masuk, dan struk akan mengikuti cabang yang dipilih
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog pilih cabang"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] hover:text-[#1C342C] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {BRANCHES.map((branch) => {
            const isCurrent = currentBranchId === branch.id;
            const isDefault = defaultBranchId === branch.id;

            return (
              <button
                key={branch.id}
                type="button"
                onClick={() => onSelectBranch(branch.id)}
                className={`group w-full min-h-[72px] px-5 py-4 rounded-2xl border text-left flex items-center justify-between gap-4 transition-colors duration-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
                  isCurrent
                    ? 'border-[#506F57] bg-[#EAF3E7]'
                    : 'border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EAF3E7] hover:border-[#506F57]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#1C342C] text-[#FCFBF8] text-sm font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    {branch.shortCode}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-[#1C342C] leading-snug">
                        {branch.name}
                      </p>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-[#1C342C] text-[#FCFBF8] text-[10px] font-bold">
                          Sedang Aktif
                        </span>
                      )}
                      {isDefault && !isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FCFBF8] border border-[#A9CD9E] text-[#506F57] text-[10px] font-bold">
                          Cabang Asal Akun
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#526B65] inline-flex items-center gap-1 truncate">
                      <MapPin
                        className="w-3.5 h-3.5 shrink-0 text-[#506F57]"
                        aria-hidden="true"
                      />
                      <span className="truncate">{branch.address}</span>
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="w-5 h-5 text-[#6F866C] group-hover:text-[#1C342C] group-hover:translate-x-0.5 transition-[color,transform] duration-100 shrink-0"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import type { ProductCategory } from '@/src/types/pos';

interface AddSupplierModalProps {
  onClose: () => void;
}

export function AddSupplierModal({ onClose }: AddSupplierModalProps) {
  const { categories, addSupplier, showToast } = useStore();
  const [companyName, setCompanyName] = useState('');
  const [salesName, setSalesName] = useState('');
  const [whatsapp, setWhatsapp] = useState('+62 ');
  const [visitDays, setVisitDays] = useState('Senin & Kamis');
  const [selectedCat, setSelectedCat] = useState<ProductCategory>(
    categories[0] ?? 'Sembako'
  );
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const handleCreateSupplier = () => {
    if (!companyName.trim() || !salesName.trim() || whatsapp.trim().length < 8) {
      const msg = 'Nama PT/CV, Nama Sales, dan nomor WhatsApp wajib diisi.';
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    const savedCompany = companyName.trim();
    addSupplier({
      companyName: savedCompany,
      salesName: salesName.trim(),
      whatsapp: whatsapp.trim(),
      visitDays: visitDays.trim() || 'Fleksibel',
      categories: [selectedCat],
      notes: notes.trim() || undefined,
    });

    showToast('success', `Supplier "${savedCompany}" berhasil ditambahkan.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.3)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1C342C]">
            Tambah Supplier &amp; Sales Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Nama Perusahaan (PT / CV)
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Contoh: PT. Sinar Sosro Distribusi"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Nama Sales
              </label>
              <input
                type="text"
                value={salesName}
                onChange={(e) => setSalesName(e.target.value)}
                placeholder="Contoh: Agus Pratama"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                No. WhatsApp
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+62 812-3456-7890"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Hari Kunjungan
              </label>
              <input
                type="text"
                value={visitDays}
                onChange={(e) => setVisitDays(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#435B4D] mb-1">
                Kategori Utama
              </label>
              <select
                value={selectedCat}
                onChange={(e) =>
                  setSelectedCat(e.target.value as ProductCategory)
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#435B4D] mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Minimal order 5 dus gratis ongkir"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C]"
            />
          </div>

          {formError && (
            <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {formError}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F6F5F0] border-t border-[#DFE5DC] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleCreateSupplier}
            className="min-h-[46px] px-6 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            Simpan Supplier
          </button>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Building2, Plus, Search, X } from 'lucide-react';
import { AddSupplierModal } from '@/src/components/modal/store-management/AddSupplierModal';
import { WhatsAppPreviewModal } from '@/src/components/modal/store-management/WhatsAppPreviewModal';
import { SupplierCard } from '@/src/components/store-management/suppliers/SupplierCard';
import { useStore } from '@/src/context/StoreContext';
import type { Supplier } from '@/src/types/pos';

export function SuppliersPage() {
  const { suppliers, products } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suppliers;
    const digitsQuery = q.replace(/\D/g, '');

    return suppliers.filter((sup) => {
      const suppliedProducts = products.filter((p) => p.supplierId === sup.id);
      const matchesSupplier =
        sup.companyName.toLowerCase().includes(q) ||
        sup.salesName.toLowerCase().includes(q) ||
        sup.whatsapp.toLowerCase().includes(q) ||
        (digitsQuery.length > 0 &&
          sup.whatsapp.replace(/\D/g, '').includes(digitsQuery)) ||
        sup.visitDays.toLowerCase().includes(q) ||
        (sup.notes?.toLowerCase().includes(q) ?? false) ||
        sup.categories.some((cat) => cat.toLowerCase().includes(q));

      if (matchesSupplier) return true;

      return suppliedProducts.some(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    });
  }, [suppliers, products, searchQuery]);

  const [waTarget, setWaTarget] = useState<{
    supplier: Supplier;
    message: string;
  } | null>(null);

  const handleOpenWhatsApp = (supplier: Supplier) => {
    const suppliedProducts = products.filter((p) => p.supplierId === supplier.id);
    const lowStockNames = suppliedProducts
      .filter(
        (p) =>
          p.stockByBranch.C1 <= p.minStockBase ||
          p.stockByBranch.C2 <= p.minStockBase ||
          p.stockByBranch.C3 <= p.minStockBase
      )
      .map((p) => `- ${p.name}`);

    const draft =
      lowStockNames.length > 0
        ? `Halo Pak/Bu ${supplier.salesName} (${supplier.companyName}),\n\nDari PODOMORO TK. Mohon info harga & jadwal kirim untuk restok barang berikut yang mulai menipis:\n${lowStockNames.join('\n')}\n\nTerima kasih.`
        : `Halo Pak/Bu ${supplier.salesName} (${supplier.companyName}),\n\nDari PODOMORO TK. Apakah jadwal kunjungan ${supplier.visitDays} minggu ini jadi? Kami berencana order stok grosir. Terima kasih.`;

    setWaTarget({ supplier, message: draft });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Supplier &amp; Tim Sales
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Daftar distributor grosir, jadwal kunjungan kanvas, produk pasokan, dan akses cepat WhatsApp
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Supplier</span>
        </button>
      </div>

      {/* Instant Live Search Bar */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#6F866C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama supplier, nama sales, nomor HP, hari kunjungan, atau nama barang yang dipasok..."
          className="w-full min-h-[46px] pl-11 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] placeholder:text-[#6F866C]/80 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Hapus pencarian supplier"
            className="w-9 h-9 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {filteredSuppliers.length === 0 ? (
        <div className="bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EFEFE8] border border-[#DFE5DC] text-[#6F866C] flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#1C342C]">
              Tidak ada supplier yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;
            </p>
            <p className="text-xs text-[#6F866C] mt-1">
              Coba kata kunci lain seperti nama PT/CV, nama sales, hari kunjungan, atau nama barang yang dipasok.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="min-h-[42px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold cursor-pointer"
          >
            Tampilkan Semua Supplier ({suppliers.length})
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredSuppliers.map((sup) => (
            <SupplierCard
              key={sup.id}
              supplier={sup}
              suppliedProducts={products.filter((p) => p.supplierId === sup.id)}
              onChatWhatsApp={handleOpenWhatsApp}
            />
          ))}
        </div>
      )}

      {showAddModal && (
        <AddSupplierModal onClose={() => setShowAddModal(false)} />
      )}

      {waTarget && (
        <WhatsAppPreviewModal
          recipientName={waTarget.supplier.salesName}
          companyName={waTarget.supplier.companyName}
          phoneNumber={waTarget.supplier.whatsapp}
          initialMessage={waTarget.message}
          onClose={() => setWaTarget(null)}
        />
      )}
    </div>
  );
}

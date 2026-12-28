import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Building2, Plus, Search, X } from 'lucide-react';
import { AddSupplierModal } from '@/src/components/modal/store-management/AddSupplierModal';
import { CompanyManagerModal } from '@/src/components/modal/store-management/CompanyManagerModal';
import { SupplierTable } from '@/src/components/store-management/suppliers/SupplierTable';
import { useCatalog } from '@/src/context/CatalogContext';
import { usePartners } from '@/src/context/PartnerContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { Supplier } from '@/src/types/pos';

export function SuppliersPage() {
  const { suppliers, deleteSupplier } = usePartners();
  const { products } = useCatalog();
  const { openConfirmDialog, showToast } = useUiFeedback();

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(
    null
  );
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const selectedSupplier = useMemo(
    () =>
      selectedSupplierId
        ? suppliers.find((s) => s.id === selectedSupplierId) ?? null
        : null,
    [suppliers, selectedSupplierId]
  );

  const filteredSuppliers = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return suppliers;
    const digitsQuery = q.replace(/\D/g, '');

    return suppliers.filter((sup) => {
      const supplierKey = sup.id;
      const suppliedProducts = products.filter(
        (p) => p.supplierId === supplierKey
      );
      const matchesSupplier =
        sup.companyName.toLowerCase().includes(q) ||
        sup.salesName.toLowerCase().includes(q) ||
        sup.whatsapp.toLowerCase().includes(q) ||
        (digitsQuery.length > 0 &&
          sup.whatsapp.replace(/\D/g, '').includes(digitsQuery)) ||
        sup.visitDays.toLowerCase().includes(q) ||
        (sup.notes?.toLowerCase().includes(q) ?? false);

      if (matchesSupplier) return true;

      return suppliedProducts.some(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    });
  }, [suppliers, products, deferredSearch]);

  const handleSearchChange = useCallback((next: string) => {
    setSearchQuery(next);
    setSelectedSupplierId(null);
  }, []);

  const handleOpenAddModal = useCallback(() => {
    setSelectedSupplierId(null);
    setEditingSupplier(null);
    setShowSupplierModal(true);
  }, []);

  const handleOpenEditModal = useCallback((supplier: Supplier) => {
    setSelectedSupplierId(null);
    setEditingSupplier(supplier);
    setShowSupplierModal(true);
  }, []);

  const handleSelectSupplier = useCallback((supplierId: string | null) => {
    if (supplierId !== null) {
      setShowSupplierModal(false);
      setEditingSupplier(null);
    }
    setSelectedSupplierId(supplierId);
  }, []);

  const handleDeleteSupplier = useCallback(
    (supplier: Supplier) => {
      openConfirmDialog({
        title: 'Hapus Data Supplier / Sales?',
        message: `Kontak sales "${supplier.salesName}" dari ${supplier.companyName} akan dihapus dari daftar supplier. Data perusahaan di Master Barang tetap aman.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
        tone: 'danger',
        onConfirm: async () => {
          if (!await deleteSupplier(supplier.id)) return;
          setSelectedSupplierId(null);
          showToast(
            'success',
            `Data sales "${supplier.salesName}" (${supplier.companyName}) telah dihapus.`,
            'Supplier Dihapus'
          );
        },
      });
    },
    [deleteSupplier, openConfirmDialog, showToast]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            Supplier &amp; Tim Sales
          </h1>
          <p className="text-sm text-[#526B65] mt-0.5">
            Daftar distributor grosir &amp; kontak sales — klik baris untuk
            melihat jadwal kunjungan, barang pasokan, dan ubah data
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCompanyModal(true)}
            className="min-h-[44px] px-4 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Building2 className="w-4 h-4 text-[#506F57]" />
            <span>Kelola Perusahaan</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="min-h-[44px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Supplier</span>
          </button>
        </div>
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
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Cari nama sales, nama perusahaan, nomor WhatsApp, hari kunjungan, atau barang pasokan..."
          className="w-full min-h-[46px] pl-11 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C] placeholder:text-[#6F866C]/80 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => handleSearchChange('')}
            aria-label="Hapus pencarian supplier"
            className="w-9 h-9 rounded-lg text-[#526B65] hover:bg-[#EFEFE8] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <SupplierTable
        suppliers={filteredSuppliers}
        products={products}
        selectedSupplierId={selectedSupplierId}
        selectedSupplier={selectedSupplier}
        searchQuery={searchQuery}
        onSelectSupplier={handleSelectSupplier}
        onEditSupplier={handleOpenEditModal}
        onDeleteSupplier={handleDeleteSupplier}
      />

      {showSupplierModal && (
        <AddSupplierModal
          editingSupplier={editingSupplier}
          onClose={() => {
            setShowSupplierModal(false);
            setEditingSupplier(null);
          }}
        />
      )}

      {showCompanyModal && (
        <CompanyManagerModal onClose={() => setShowCompanyModal(false)} />
      )}
    </div>
  );
}

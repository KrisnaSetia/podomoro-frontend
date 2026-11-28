import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Search, UserPlus, Users, X } from 'lucide-react';
import { useStore } from '@/src/context/StoreContext';
import type { Customer, CustomerType } from '@/src/types/pos';
import { hasForbiddenCustomerNameKeyword } from '@/src/utils/posHelpers';

interface CustomerModalProps {
  customers: Customer[];
  selectedCustomer: Customer | null;
  onClose: () => void;
  onSelectCustomer: (customer: Customer | null) => void;
  onAddCustomer: (customer: Pick<Customer, 'name' | 'phone' | 'type'>) => Customer;
}

export function CustomerModal({
  customers,
  selectedCustomer,
  onClose,
  onSelectCustomer,
  onAddCustomer,
}: CustomerModalProps) {
  const { showToast } = useStore();
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Strictly 3 fields for Tambah Baru
  const [fullName, setFullName] = useState('');
  const [phoneSuffix, setPhoneSuffix] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('Eceran');
  const [formError, setFormError] = useState('');

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const digitsQuery = q.replace(/\D/g, '');
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (digitsQuery.length > 0 &&
        c.phone.replace(/\D/g, '').includes(digitsQuery)) ||
      c.type.toLowerCase().includes(q)
    );
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      const msg = 'Nama lengkap wajib diisi.';
      setFormError(msg);
      showToast('error', msg);
      return;
    }
    const digits = phoneSuffix.replace(/\D/g, '');
    if (digits.length < 8) {
      const msg = 'Nomor HP minimal 8 digit setelah +62.';
      setFormError(msg);
      showToast('error', msg);
      return;
    }

    const created = onAddCustomer({
      name: fullName.trim(),
      phone: `+62 ${digits}`,
      type: customerType,
    });
    onSelectCustomer(created);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C342C]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="w-full max-w-[480px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_24px_48px_-16px_rgba(28,52,44,0.28)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE5DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EAF3E7] text-[#506F57] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2
              id="customer-modal-title"
              className="text-lg font-bold text-[#1C342C]"
            >
              {isAdding ? 'Tambah Pelanggan Baru' : 'Pilih Pelanggan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-10 h-10 rounded-xl text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isAdding ? (
          <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
            <div>
              <label
                htmlFor="cust-name"
                className="block text-sm font-semibold text-[#435B4D] mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="cust-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFormError('');
                }}
                placeholder="Contoh: Warung Pak Slamet"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
              />
              {hasForbiddenCustomerNameKeyword(fullName) && (
                <div className="mt-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Peringatan: Nama pelanggan mengandung kata &ldquo;Podomoro&rdquo;
                    atau &ldquo;Cabang&rdquo;. Sebaiknya gunakan nama asli pelanggan
                    atau warungnya tanpa embel-embel cabang.
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="cust-phone"
                className="block text-sm font-semibold text-[#435B4D] mb-1.5"
              >
                No. HP
              </label>
              <div className="flex">
                <span className="min-h-[44px] px-3.5 rounded-l-xl border border-r-0 border-[#D4DDD1] bg-[#EFEFE8] text-[#1C342C] text-sm font-bold flex items-center">
                  +62
                </span>
                <input
                  id="cust-phone"
                  type="tel"
                  value={phoneSuffix}
                  onChange={(e) => {
                    setPhoneSuffix(e.target.value.replace(/[^\d-\s]/g, ''));
                    setFormError('');
                  }}
                  placeholder="812-3456-7890"
                  className="flex-1 min-h-[44px] px-3.5 rounded-r-xl border border-[#D4DDD1] bg-[#FFFFFF] text-[#1C342C] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#435B4D] mb-1.5">
                Tipe Pelanggan
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Eceran', 'Grosir', 'Langganan'] as CustomerType[]).map(
                  (type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCustomerType(type)}
                      className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        customerType === type
                          ? 'bg-[#1C342C] border-[#1C342C] text-[#FCFBF8]'
                          : 'bg-[#F6F5F0] border-[#DFE5DC] text-[#435B4D] hover:bg-[#EAF3E7]'
                      }`}
                    >
                      {type}
                    </button>
                  )
                )}
              </div>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] text-[#435B4D] font-semibold text-sm cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                className="min-h-[46px] px-6 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-bold text-sm cursor-pointer"
              >
                Simpan &amp; Pilih
              </button>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, tipe, atau nomor HP..."
                  className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FFFFFF] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Hapus pencarian pelanggan"
                    className="w-8 h-8 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Baru</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
              {/* Pelanggan Umum Option */}
              <button
                type="button"
                onClick={() => {
                  onSelectCustomer(null);
                  onClose();
                }}
                className={`w-full min-h-[54px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                  selectedCustomer === null
                    ? 'bg-[#EAF3E7] border-[#506F57]'
                    : 'bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-[#1C342C]">
                    Pelanggan Umum (Tanpa Nama)
                  </p>
                  <p className="text-xs text-[#6F866C]">Transaksi eceran biasa</p>
                </div>
                {selectedCustomer === null && (
                  <Check className="w-5 h-5 text-[#506F57]" />
                )}
              </button>

              {filtered.map((customer) => {
                const isSelected = selectedCustomer?.id === customer.id;
                return (
                  <button
                    key={customer.id}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(customer);
                      onClose();
                    }}
                    className={`w-full min-h-[58px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EAF3E7] border-[#506F57]'
                        : 'bg-[#FCFBF8] border-[#DFE5DC] hover:bg-[#EAF3E7]/60'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-[#1C342C]">
                        {customer.name}
                      </p>
                      <p className="text-xs text-[#526B65] tabular-nums">
                        {customer.phone} · {customer.type}
                      </p>
                    </div>
                    {isSelected && <Check className="w-5 h-5 text-[#506F57]" />}
                  </button>
                );
              })}

              {filtered.length === 0 && search.trim() && (
                <div className="rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] p-5 text-center space-y-1.5">
                  <p className="text-xs font-bold text-[#1C342C]">
                    Pelanggan &ldquo;{search.trim()}&rdquo; tidak ditemukan
                  </p>
                  <p className="text-[11px] text-[#6F866C]">
                    Periksa ejaan nama / nomor HP atau klik Tambah Baru di atas.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

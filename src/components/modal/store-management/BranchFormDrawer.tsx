import { useEffect, useState, type FormEvent } from 'react';
import { Building2, MapPin, Phone, Star } from 'lucide-react';
import { SlideOverDrawer } from '@/src/components/SlideOverDrawer';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { BranchInfo } from '@/src/types/auth';

interface BranchFormDrawerProps {
  editingBranch?: BranchInfo | null;
  onClose: () => void;
}

export function BranchFormDrawer({
  editingBranch,
  onClose,
}: BranchFormDrawerProps) {
  const { addBranch, updateBranch, branches } = useSettings();
  const { showToast } = useUiFeedback();

  const isEdit = Boolean(editingBranch);
  const [name, setName] = useState(editingBranch?.name ?? '');
  const [code, setCode] = useState(
    editingBranch ? editingBranch.code || editingBranch.shortCode : `C${branches.length + 1}`
  );
  const [address, setAddress] = useState(editingBranch?.address ?? '');
  const [phone, setPhone] = useState(editingBranch?.phone ?? '');
  const [isMainBranch, setIsMainBranch] = useState(
    Boolean(editingBranch?.isMainBranch)
  );

  useEffect(() => {
    if (editingBranch) {
      setName(editingBranch.name);
      setCode(editingBranch.code || editingBranch.shortCode);
      setAddress(editingBranch.address);
      setPhone(editingBranch.phone ?? '');
      setIsMainBranch(Boolean(editingBranch.isMainBranch));
    } else {
      const nextNum = branches.length + 1;
      setName('');
      setCode(`C${nextNum}`);
      setAddress('');
      setPhone('');
      setIsMainBranch(false);
    }
  }, [editingBranch, branches.length]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !address.trim()) {
      showToast('error', 'Nama cabang dan alamat lengkap wajib diisi.');
      return;
    }

    if (editingBranch) {
      const res = updateBranch(editingBranch.id, {
        name: name.trim(),
        code: code.trim() || editingBranch.code,
        address: address.trim(),
        phone: phone.trim() || undefined,
        isMainBranch,
      });
      if (!res.ok) {
        showToast('error', res.error ?? 'Gagal memperbarui cabang.');
        return;
      }
      showToast('success', `Cabang "${name.trim()}" berhasil diperbarui.`);
      onClose();
      return;
    }

    const res = addBranch({
      name: name.trim(),
      code: code.trim() || undefined,
      address: address.trim(),
      phone: phone.trim() || undefined,
      isMainBranch,
    });
    if (!res.ok) {
      showToast('error', res.error ?? 'Gagal menambahkan cabang.');
      return;
    }
    showToast('success', `Cabang baru "${name.trim()}" berhasil ditambahkan.`);
    onClose();
  };

  return (
    <SlideOverDrawer
      onClose={onClose}
      size="md"
      icon={<Building2 className="w-5 h-5" />}
      title={isEdit ? 'Edit Cabang Toko' : 'Tambah Cabang Baru'}
      subtitle={
        isEdit
          ? 'Perbarui nama, kode, alamat, atau status pusat cabang ini.'
          : 'Cabang baru akan langsung tersedia di pilihan kasir POS & stok.'
      }
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="branch-form-drawer"
            className="min-h-[42px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm cursor-pointer"
          >
            {isEdit ? 'Simpan Perubahan' : 'Simpan Cabang'}
          </button>
        </div>
      }
    >
      <form
        id="branch-form-drawer"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="branch-name"
              className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
            >
              Nama Cabang
            </label>
            <input
              id="branch-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Cabang Bekasi Timur"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
            />
          </div>
          <div>
            <label
              htmlFor="branch-code"
              className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
            >
              Kode Cabang
            </label>
            <input
              id="branch-code"
              type="text"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="C4"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-mono uppercase text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="branch-address"
            className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
          >
            Alamat Lengkap
          </label>
          <div className="relative">
            <MapPin
              className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-3 pointer-events-none"
              aria-hidden="true"
            />
            <textarea
              id="branch-address"
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jl. Raya Narogong KM 12, Bekasi"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="branch-phone"
            className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
          >
            No. Telepon / WA Cabang (Opsional)
          </label>
          <div className="relative">
            <Phone
              className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="branch-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="021-8260-xxxx atau 0812-xxxx-xxxx"
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] p-3.5 cursor-pointer">
          <input
            type="checkbox"
            checked={isMainBranch}
            disabled={Boolean(editingBranch?.isMainBranch)}
            onChange={(e) => setIsMainBranch(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#1C342C] rounded cursor-pointer"
          />
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1C342C]">
              <Star className="w-3.5 h-3.5 text-[#506F57]" />
              <span>Tandai sebagai Cabang Pusat</span>
            </span>
            <p className="mt-0.5 text-xs text-[#526B65]">
              {editingBranch?.isMainBranch
                ? 'Cabang ini sedang menjadi Pusat utama. Untuk mengganti Pusat, tandai cabang lain.'
                : 'Cabang Pusat digunakan sebagai lokasi rujukan utama operasional toko.'}
            </p>
          </div>
        </label>
      </form>
    </SlideOverDrawer>
  );
}

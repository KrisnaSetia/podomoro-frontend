import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  ImagePlus,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Save,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { DataTable, type DataTableColumn } from '@/src/components/DataTable';
import { BranchFormDrawer } from '@/src/components/modal/store-management/BranchFormDrawer';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import type { BranchInfo } from '@/src/types/auth';

const ALLOWED_LOGO_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_LOGO_SIZE_BYTES = 200 * 1024; // 200 KB

export function StoreInfoPage() {
  const {
    storeProfile,
    updateStoreProfile,
    isStoreNameRegistered,
    activeBranches,
    deleteBranch,
  } = useSettings();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const [storeName, setStoreName] = useState(storeProfile.storeName);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(storeProfile.logoUrl);
  const [ownerName, setOwnerName] = useState(storeProfile.ownerName);
  const [ownerEmail, setOwnerEmail] = useState(storeProfile.ownerEmail);
  const [ownerPhone, setOwnerPhone] = useState(storeProfile.ownerPhone ?? '');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [isBranchDrawerOpen, setIsBranchDrawerOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchInfo | null>(null);

  useEffect(() => {
    setStoreName(storeProfile.storeName);
    setLogoUrl(storeProfile.logoUrl);
    setOwnerName(storeProfile.ownerName);
    setOwnerEmail(storeProfile.ownerEmail);
    setOwnerPhone(storeProfile.ownerPhone ?? '');
  }, [storeProfile]);

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
      showToast(
        'error',
        'Format file tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.'
      );
      return;
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      showToast(
        'error',
        'Ukuran logo melebihi 200 KB. Pilih gambar dengan ukuran lebih kecil.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!storeName.trim()) {
      showToast('error', 'Nama toko tidak boleh kosong.');
      return;
    }
    if (isStoreNameRegistered(storeName, storeProfile.storeId)) {
      showToast(
        'error',
        `Nama toko "${storeName.trim()}" sudah digunakan oleh workspace toko lain.`
      );
      return;
    }
    if (!ownerName.trim() || !ownerEmail.trim()) {
      showToast('error', 'Nama dan email pemilik wajib diisi.');
      return;
    }

    updateStoreProfile({
      storeName: storeName.trim(),
      logoUrl,
      ownerName: ownerName.trim(),
      ownerEmail: ownerEmail.trim(),
      ownerPhone: ownerPhone.trim() || undefined,
    });
    showToast('success', 'Profil toko & pemilik berhasil disimpan.');
  };

  const handleOpenAddBranch = () => {
    setEditingBranch(null);
    setIsBranchDrawerOpen(true);
  };

  const handleOpenEditBranch = (branch: BranchInfo) => {
    setEditingBranch(branch);
    setIsBranchDrawerOpen(true);
  };

  const handleRequestDeleteBranch = (branch: BranchInfo) => {
    if (activeBranches.length <= 1) {
      showToast('error', 'Minimal harus tersisa 1 cabang aktif.');
      return;
    }
    openConfirmDialog({
      title: 'Hapus Cabang Toko',
      message: `Hapus cabang "${branch.name}" (${branch.code}) dari daftar cabang aktif?`,
      confirmLabel: 'Ya, Hapus',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        const res = deleteBranch(branch.id);
        if (!res.ok) {
          showToast('error', res.error ?? 'Gagal menghapus cabang.');
          return;
        }
        if (editingBranch?.id === branch.id) {
          setIsBranchDrawerOpen(false);
          setEditingBranch(null);
        }
        showToast('success', `Cabang "${branch.name}" berhasil dihapus.`);
      },
    });
  };

  const branchColumns: DataTableColumn<BranchInfo>[] = [
    {
      id: 'code',
      header: 'Kode',
      cellClassName: 'w-[96px]',
      renderCell: (branch) => (
        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold font-mono">
          {branch.code || branch.shortCode}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Nama Cabang & Alamat',
      renderCell: (branch) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#1C342C]">{branch.name}</span>
            {branch.isMainBranch && (
              <span className="px-2 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[10px] font-bold">
                Pusat
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-start gap-1 text-xs text-[#526B65]">
            <MapPin className="w-3.5 h-3.5 text-[#6F866C] shrink-0 mt-0.5" />
            <span>{branch.address}</span>
          </p>
        </div>
      ),
    },
    {
      id: 'phone',
      header: 'Kontak',
      cellClassName: 'whitespace-nowrap',
      renderCell: (branch) => (
        <span className="text-xs text-[#435B4D] tabular-nums">
          {branch.phone || '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Aksi',
      align: 'right',
      cellClassName: 'w-[140px] text-right whitespace-nowrap',
      renderCell: (branch) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenEditBranch(branch)}
            className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            disabled={activeBranches.length <= 1}
            onClick={() => handleRequestDeleteBranch(branch)}
            title={
              activeBranches.length <= 1
                ? 'Minimal harus tersisa 1 cabang aktif'
                : 'Hapus cabang'
            }
            aria-label={`Hapus ${branch.name}`}
            className="w-8 h-8 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C342C] tracking-tight">
          Informasi Toko &amp; Pemilik
        </h1>
        <p className="text-xs sm:text-sm text-[#526B65] mt-0.5">
          Kelola identitas toko (nama &amp; logo yang tampil di aplikasi dan struk), data pemilik, serta daftar cabang aktif.
        </p>
      </div>

      {/* Section 1: Profil Toko & Pemilik */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-5 sm:p-6 shadow-[0_6px_18px_-10px_rgba(28,52,44,0.1)] space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8ECE5]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C342C]">
                Profil Toko &amp; Pemilik
              </h2>
              <p className="text-xs text-[#526B65]">
                Perubahan nama &amp; logo otomatis diterapkan pada top bar dan header struk thermal.
              </p>
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Profil</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Logo Upload */}
          <div className="w-full md:w-[210px] shrink-0 rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-4 flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-2xl bg-[#EFEFE8] border border-[#DFE5DC] flex items-center justify-center overflow-hidden mb-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={storeName || 'Logo Toko'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-10 h-10 text-[#6F866C]" />
              )}
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleLogoFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="min-h-[36px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{logoUrl ? 'Ganti Logo' : 'Upload Logo'}</span>
              </button>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl(undefined)}
                  aria-label="Hapus logo toko"
                  className="w-9 h-9 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="mt-2.5 text-[11px] text-[#6F866C]">
              Format: JPG, PNG, WEBP • Maks. 200 KB
            </p>
          </div>

          {/* Form Inputs */}
          <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="store-profile-name"
                className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
              >
                Nama Toko
              </label>
              <input
                id="store-profile-name"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="Nama toko Anda"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm font-semibold text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
            </div>

            <div>
              <label
                htmlFor="store-owner-name"
                className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
              >
                Nama Pemilik
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="store-owner-name"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nama lengkap pemilik"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="store-owner-email"
                className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
              >
                Email Pemilik
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="store-owner-email"
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="pemilik@toko.id"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="store-owner-phone"
                className="block text-xs font-bold uppercase tracking-wider text-[#526B65] mb-1.5"
              >
                No. HP / WhatsApp Pemilik
              </label>
              <div className="relative">
                <Phone
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="store-owner-phone"
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] text-sm text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                />
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Section 2: Daftar Cabang Toko (Inline Split-Pane) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C342C]">
                Daftar Cabang Toko ({activeBranches.length})
              </h2>
              <p className="text-xs text-[#526B65]">
                Tambah atau ubah cabang operasional yang muncul di POS dan laporan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddBranch}
            className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Cabang</span>
          </button>
        </div>

        <DataTable<BranchInfo>
          tableType="table-only"
          columns={branchColumns}
          data={activeBranches}
          getRowKey={(branch) => branch.id}
          getRowClassName={(branch) =>
            editingBranch?.id === branch.id ? 'bg-[#EAF3E7]/60' : ''
          }
        />

        {isBranchDrawerOpen && (
          <BranchFormDrawer
            editingBranch={editingBranch}
            onClose={() => {
              setIsBranchDrawerOpen(false);
              setEditingBranch(null);
            }}
          />
        )}
      </section>
    </div>
  );
}

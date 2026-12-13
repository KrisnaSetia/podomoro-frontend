---
name: reusable-ui-components
description: >-
  Panduan pembuatan dan pengelolaan komponen UI reusable di PODOMORO TK
  (lokasi file, konvensi Tailwind CSS v4, palet warna, animasi ringan Motion,
  aksesibilitas, dan penggunaan komponen shared seperti SelectDropdown).
  Gunakan skill ini saat membuat atau memodifikasi komponen UI lintas modul
  di src/components/.
---

# Panduan Komponen UI Reusable — PODOMORO TK

Dokumen ini menjadi acuan baku untuk membuat, menata, memberi animasi ringan, dan mengelola komponen UI yang dapat dipakai ulang (*reusable*) di proyek **PODOMORO TK**.

---

## 1. Penempatan & Manajemen File

1. **Komponen Lintas Modul (Shared UI)**
   - Simpan langsung di root `src/components/` dengan nama PascalCase (contoh: `src/components/SelectDropdown.tsx`, `src/components/ProductThumbnail.tsx`, `src/components/DateRangeFilterBar.tsx`, `src/components/ToastContainer.tsx`).
   - Dilarang membuat barrel file `index.ts` di folder mana pun; selalu impor secara langsung dengan alias `@/src/components/<NamaKomponen>`.
2. **Komponen Spesifik Domain**
   - Simpan di subfolder domain masing-masing (`src/components/pos/`, `src/components/store-management/<fitur>/`, `src/components/top-bar/`, `src/components/modal/<domain>/`).
   - Jika komponen spesifik domain mulai dipakai di lebih dari satu modul, pindahkan ke `src/components/`.
3. **Kemasukan Props & Tipe**
   - Gunakan TypeScript generics jika komponen bekerja dengan nilai bertipe spesifik (misal `SelectDropdown<T extends string>`).
   - Ekspor interface opsi/props yang dibutuhkan pemanggil bersama komponennya (misal `export interface SelectDropdownOption<T>`).

---

## 2. Aturan Styling (Tailwind CSS v4), Palet Warna & Anti-Clipping

Seluruh komponen reusable wajib menggunakan utility class **Tailwind CSS v4** dengan palet *warm-stone & forest-sage*:
- **Larangan `#FFFFFF`**: Jangan gunakan putih murni `#FFFFFF` atau `bg-white` pada UI (terlalu silau). Gunakan **`#FCFBF8`** (*Warm Ivory*) untuk surface/input/kartu/popover.
- **Surface & Canvas**: `#F6F5F0` (canvas), `#FCFBF8` (surface kartu/input/popover), `#EFEFE8` (subtle), `#DFE5DC` (border utama), `#D4DDD1` (border input).
- **Aksen & Teks**: `#1C342C` (forest gelap / teks utama / CTA aktif), `#506F57` (forest sage / ikon / aksen aktif), `#435B4D` (teks sekunder), `#6F866C` (muted), `#EAF3E7` (sage tint lembut untuk item terpilih / hover), `#A9CD9E` (border sage).
- **Anti-Clipping & Anti-Jump di Container Scroll**: Untuk elemen aktif di dalam container `overflow-x-auto`, pertahankan `border` tetap `1px` dan gunakan `ring-1 ring-inset` (bukan `border-2` yang menggeser konten 1px atau `ring` luar yang terpotong), serta taruh padding di **dalam** container scroll (`px-3 sm:px-4 pt-1.5 pb-3`).
- **Responsif dari `320px` + Batas `max-w`**: Semua komponen harus aman pada lebar `320px` (pakai `min-w-0`, `truncate`, `flex-wrap` bila perlu) dan memiliki batas `max-w` pada layar ultrawide. Lihat `.agents/ux-guidelines.md` untuk tangga breakpoint lengkap.
- **Varian & Ukuran**: Sediakan prop terstruktur (`variant`, `size`) dibanding menumpuk override class manual di setiap pemanggil.

---

## 3. Animasi Ringan (Motion + Tailwind Transitions)

- Gunakan **animasi yang ringan dan cepat** (`duration: 0.12 - 0.16s`, `ease: 'easeOut'`) agar kasir tetap responsif di perangkat POS.
- Untuk elemen muncul/hilang seperti popover atau menu dropdown, gunakan `AnimatePresence` + `motion.div` dari `'motion/react'` dengan properti GPU-friendly (`opacity`, `y`, `scale`):
  ```tsx
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0, y: -4, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -4, scale: 0.98 }}
        transition={{ duration: 0.14, ease: 'easeOut' }}
      >
        ...
      </motion.div>
    )}
  </AnimatePresence>
  ```
- Untuk rotasi ikon kecil (seperti chevron) dan transisi hover warna/border, cukup gunakan CSS transition Tailwind (`transition-colors`, `transition-transform duration-150`).

---

## 4. Aksesibilitas & Interaksi Standar

- **Dropdown / Popover (`SelectDropdown`)**:
  - Gunakan atribut ARIA yang tepat: `aria-haspopup="listbox"`, `aria-expanded`, `role="listbox"`, `role="option"`, `aria-selected`.
  - Wajib mendukung tutup menu saat **klik di luar container** (`mousedown` listener) dan tombol **`Escape`** (mengembalikan fokus ke trigger).
- **Dialog / Modal (`ModalShell`)**:
  - Bungkus modal standar dengan `@/src/components/ModalShell` agar konsisten memakai permukaan `#FCFBF8` (*Warm Ivory*, tanpa `#FFFFFF`), radius `rounded-3xl`, ikon & tombol tutup bulat (`rounded-full`), `max-h-[90dvh]` dengan body scrollable, serta tutup via tombol `Escape` dan klik backdrop.
  - Gunakan tombol & segmented tab berbentuk pill (`rounded-full`) dan kartu bagian internal yang ringan (`bg-[#F6F5F0]/80 border-[#ECEFE9] rounded-2xl`).
- **Komponen Interaktif Lain**:
  - Hindari `window.alert` / `window.confirm`; gunakan `showToast` dan `openConfirmDialog` dari `useUiFeedback()`.

---

## 5. Daftar Komponen Shared Saat Ini (`src/components/`)

| Komponen | Lokasi | Kegunaan |
| :--- | :--- | :--- |
| `ModalShell` | `src/components/ModalShell.tsx` | Kerangka modal/dialog reusable (`size`: `sm` \| `md` \| `lg` \| `xl`, ikon bulat, footer opsional, `Escape` + backdrop close, animasi Motion ringan, nyaman di mata `#FCFBF8`). |
| `SelectDropdown` | `src/components/SelectDropdown.tsx` | Custom dropdown ter-style (varian `pill` \| `soft` \| `surface`, ukuran `sm` \| `md`, ikon opsional, deskripsi opsi, animasi Motion ringan). |
| `DateRangeFilterBar` | `src/components/DateRangeFilterBar.tsx` | Filter tanggal cepat (*Hari Ini*, *Kemarin*, *Minggu Ini*, *Bulan Ini*) + rentang kustom. |
| `ProductThumbnail` | `src/components/ProductThumbnail.tsx` | Thumbnail foto produk dengan fallback ikon paket otomatis. |
| `ToastContainer` | `src/components/ToastContainer.tsx` | Pop-up notifikasi sukses/error dan host `ConfirmDialogModal`. |

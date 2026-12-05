# Standar UX Engineering: Warna Nyaman, Anti-Clipping & Responsivitas

Dokumen acuan standar UX & UI Engineering untuk **PODOMORO TK** agar seluruh antarmuka nyaman dipandang berjam-jam oleh kasir/admin, bebas cacat visual, dan responsif penuh dari layar HP kecil (`320px`) hingga monitor ultrawide.

---

## 1. Aturan Warna Putih Nyaman (Larangan `#FFFFFF`)

- **Dilarang keras** menggunakan putih murni `#FFFFFF` / `bg-white` pada layar UI (kecuali aturan `@media print` untuk kertas struk fisik). Putih murni terlalu silau (*blue-light glare*) untuk penggunaan kasir jangka panjang.
- Gunakan hierarki putih hangat (*Warm Off-White / Ivory*) dari palet `src/index.css`:
  - **Surface / Kartu / Input / Popover / Teks di atas gelap**: `#FCFBF8` (`--color-bone-surface` — *Warm Ivory*, putih lembut yang nyaman di mata).
  - **Canvas / Latar Utama**: `#F6F5F0` (`--color-bone-canvas` — *Warm Stone*).
  - **Subtle / Area Tersembunyi / Disabled**: `#EFEFE8` (`--color-bone-subtle` — *Warm Oat*).
  - **Border Utama & Divider**: `#DFE5DC` (surface border) dan `#D4DDD1` (input border).
  - **Aksen Aktif**: `#1C342C` (Forest Dark), `#506F57` (Forest Sage), `#EAF3E7` (Sage Tint), `#A9CD9E` (Sage Border).

---

## 2. Pencegahan Stroke / Shadow Terpotong (`Overflow Clipping`)

Ketika membuat daftar kartu/pill horizontal dengan `overflow-x-auto` (seperti strip kategori POS):
1. **Letakkan padding di dalam container yang scroll** (`px-3 sm:px-4 pt-1.5 pb-3` pada elemen `overflow-x-auto`), bukan hanya di wrapper luar — agar shadow dan border kartu pertama/terakhir tidak terpotong di tepi viewport scroll.
2. **Pertahankan ketebalan `border` tetap konsisten (`1px` pada state aktif & non-aktif)**, dan gunakan `ring-1 ring-inset` (`focus-visible:ring-inset`) untuk menebalkan stroke aktif alih-alih mengganti `border` ke `border-2` atau `ring` keluar — agar konten kartu tidak bergeser/naik 1px saat dipilih dan stroke tidak terpotong di tepi `overflow-x-auto`.

---

## 3. Tangga Responsivitas (`320px` → Ultrawide) & Batas Maksimum Konten

Seluruh halaman dan komponen wajib diuji serta dirancang mengikuti tangga breakpoint berikut tanpa scroll horizontal yang tidak disengaja:

| Tier Layar | Lebar (`px`) | Tailwind Prefix | Pola Layout POS & Aplikasi |
| :--- | :--- | :--- | :--- |
| **Mobile Kecil** | `320px – 359px` | *(default)* | TopBar wrap 2 baris rapi (`min-w-0`), grid produk `1 kolom` agar teks/harga terbaca lega, kategori scroll horizontal (`min-w-[104px]`), keranjang diakses via **sticky bottom bar + full-screen drawer** (`h-dvh`), numpad stack 1 kolom. |
| **Mobile Standar** | `360px – 639px` | `min-[360px]:` | Grid produk `2 kolom`, kontrol TopBar ringkas tanpa overflow horizontal. |
| **Tablet** | `640px – 1023px` | `sm:` / `md:` | TopBar kembali ke `1 baris`, kartu produk auto-fill proporsional (`minmax(168px, 196px)`), numpad 2 kolom (`md:grid-cols-12`), keranjang via slide-over drawer (`max-w-[420px]`). |
| **Laptop & Desktop** | `1024px – 1535px` | `lg:` / `xl:` | Split layout permanen 2 kolom: Katalog kiri (`flex-1 min-w-0`) + Keranjang kanan (`lg:w-[360px] xl:w-[410px]`), kartu produk terbatasi lebar `168px–196px`. |
| **Layar Besar / Ultrawide** | `≥ 1536px` | `2xl:` | Kartu produk tetap proporsional (`max 196px` per kartu), pill Tanggal & Jam tampil penuh (`2xl:flex`), lebar panel keranjang `2xl:w-[440px]`, konten terpusat dalam `max-w-[1800px]`. |

### Batas Lebar Maksimum Konten (`Max-Width Caps`)
Agar elemen tidak melebar berlebihan (*over-stretched*) pada monitor 2K/4K/Ultrawide:
- **Workspace POS (`PosPage` & `TransactionHistoryPage`)**: dibatasi `max-w-[1800px] w-full mx-auto` di atas latar `#F6F5F0`.
- **Halaman Pilihan Modul (`ModuleSelectPage`)**: dibatasi `max-w-[1440px] w-full mx-auto`.
- **Halaman Pengelolaan & Laporan (`StoreManagementPage`)**: konten utama dibatasi `max-w-[1160px] mx-auto`.
- **Kontainer Baca / Detail Nota / Numpad**: dibatasi `max-w-[660px]`–`max-w-[780px]`.

---

## 4. Scrollbar Ramping & Ramah Mata

- Scrollbar bawaan OS/browser digantikan secara global di `src/index.css` dengan gaya **slim pill (`6px`)** tanpa tombol panah, track transparan (menyatu dengan `#F6F5F0` / `#FCFBF8`), dan thumb lembut `#C7D2C3` (hover `#6F866C`, active `#506F57`).

---

## 5. Tipografi Aplikasi

- **Inter** (400, 500, 600, 700) adalah font utama untuk teks antarmuka dan angka kasir melalui `--font-sans`. Gunakan `tabular-nums` pada harga, kuantitas, dan total yang perlu sejajar.
- **Plus Jakarta Sans** (600, 700, 800) digunakan untuk judul `h1`, `h2`, dan `h3` melalui `--font-display`.
- **Monospace** digunakan untuk struk thermal 58 mm dan 80 mm. Pertahankan `font-mono` pada pratinjau struk dan aturan monospace `.thermal-receipt-sheet` di `@media print`.

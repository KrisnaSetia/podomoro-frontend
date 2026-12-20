# AGENTS.md

## Stack
React 19, TypeScript 7, Vite 8, Tailwind CSS v4, React Router (`react-router-dom`), Lucide React, Motion. Client-side state terpisah per domain via React Context (`UiFeedbackContext`, `SessionContext`, `SettingsContext`, `PartnerContext`, `CatalogContext`, `InventoryContext`, `SalesContext`) dengan abstraksi data layer `src/services/` (default mock in-memory, siap beralih ke REST API PostgreSQL melalui `VITE_API_BASE_URL` + offline queue).

## Commands
- Install: `npm install --legacy-peer-deps` (on Windows PowerShell if `npm.ps1` is blocked, use `npm.cmd`)
- Dev server: `npm run dev` (serves on `http://localhost:3000`)
- Type-check: `npm run lint` (or `.\node_modules\.bin\tsc.cmd --noEmit`)
- Build: `npm run build` (or `.\node_modules\.bin\vite.cmd build`)
- Preview: `npm run preview`

## Conventions
- Pages/screens live in `src/pages/<domain>/` and always end with `*Page.tsx` (`LoginPage.tsx`, `PosPage.tsx`, `MasterProductsPage.tsx`, `CustomersPage.tsx`, etc.).
- Granular UI components live in `src/components/<domain>/` (`auth/`, `home/`, `top-bar/`, `pos/`, `store-management/<feature>/`, `modal/<domain>/`). Cross-module shared UI (`DataTable`, `DateRangeFilterBar`, `DetailSlidePanel`, `ModalShell`, `ProductThumbnail`, `SelectDropdown`, `SlideOverDrawer`, `ToastContainer`) stays directly at `src/components/` root.
- Reusable dropdowns & modals: always use `@/src/components/SelectDropdown` (portal anti-clipping, zero raw `<select>` elements anywhere in `src/`) and `@/src/components/ModalShell` for all centered Pop-Up modals (both POS & confirmation dialogs and all Add/Edit/Manage forms in `/admin/*`, styled with Tailwind CSS v4 + lightweight `motion/react` animation). See `.agents/skills/reusable-ui-components/SKILL.md` for full reusable component guidelines.
- Imports: always use direct file imports with the `@/src/...` path alias (`@/* -> ./*`). Do NOT create barrel `index.ts` files.
- Styling: Tailwind CSS v4 utility classes preserving the warm-stone & forest-sage palette (`#F6F5F0`, `#FCFBF8`, `#1C342C`, `#506F57`, `#EAF3E7`, `#DFE5DC`). Never use harsh pure white (`#FFFFFF` / `bg-white`) on UI surfaces or inputs — always use `#FCFBF8` (Warm Ivory) for eye comfort.
- Responsiveness & Layout Caps: All UI must work cleanly from `320px` small mobile (`320px` → `360px+` → tablet `640px/768px` → laptop `1024px/1280px` → ultrawide `1536px+`) with explicit `max-w` content caps (`max-w-[1800px]` for POS, `max-w-[1160px]` for Store Management). See `.agents/ux-guidelines.md`.
- User feedback: use `showToast` and `openConfirmDialog` from `useUiFeedback()` instead of `window.alert` or `window.confirm`.
- Pembayaran POS: hanya mendukung **Tunai** (`tunai`) dan **Transfer / QRIS** (`transfer_qris`). Fitur Piutang / Tempo / DP / Cicilan telah dihapus total sesuai aturan bisnis.

## Directory Map
- `src/App.tsx`: Root shell menyusun `StoreProvider`, `SessionProvider`, `AppRouter`, dan `ToastContainer`.
- `src/routes/`: URL-based routing (`AppRouter.tsx`) dan route guards (`RouteGuards.tsx`: `RequireUnboundOrAuthFlow`, `RequireBoundGuest`, `RequireAuth`, `RequireRole`, `RequireOnline`).
- `src/context/`: State terpisah per domain pada platform **PurnaKas** dengan **isolasi & persistensi workspace per `storeId` di `localStorage`** (1 registrasi = 1 toko unik; sesi tersimpan otomatis / auto-login saat refresh atau buka ulang tanpa menimpa toko demo `demo-podomoro` maupun toko terdaftar lainnya):
  - `UiFeedbackContext.tsx` (`useUiFeedback`: toast & confirm dialog)
  - `SessionContext.tsx` (`useSession`: `deviceBinding` per perangkat, autentikasi **Supabase Auth** + MFA TOTP + Google OAuth untuk Owner, Username+PIN di `/account-login` untuk perangkat terikat, **POS Lock 1 user aktif per cabang** + auto-release & deteksi **Remote Revoke** lintas tab, status Online/Offline)
  - `SettingsContext.tsx` (`useSettings`: `activeStoreId`, `storeProfile` white-label dinamis per `storeId`, `branches`/`activeBranches` dinamis + `registerNewStore`, `users` per toko & `allUsers` lintas toko untuk autentikasi + edit/hapus/ganti & reset password, `branchSettings` perangkat POS, `reviewFlags`)
  - `PartnerContext.tsx` (`usePartners`: `suppliers`, `supplierCompanies`, `customers` terisolasi per `activeStoreId`)
  - `CatalogContext.tsx` (`useCatalog`: `products`, `categories` terisolasi per `activeStoreId`)
  - `InventoryContext.tsx` (`useInventory`: `stockMovements`, `stockTransfers` BERHASIL/REFUND, `receiveGoods`, opname/saldo awal terisolasi per `activeStoreId`)
  - `SalesContext.tsx` (`useSales`: `transactions`, `heldCarts`, `completeSale` + trigger transfer otomatis POS, `processReturnVoid` + status REFUND terisolasi per `activeStoreId`)
  - `StoreContext.tsx` (composer `StoreProvider` & facade tipis kompatibilitas `useStore`)
- `src/domain/`: Pure TypeScript business logic bebas React (`unitConversion.ts`, `inventoryMath.ts`, `pricingGuard.ts`, `rbac.ts`).
- `src/services/`: Abstraksi data layer (`apiClient.ts`, `endpoints.ts`, `offlineQueue.ts`, serta `authService.ts`, `catalogService.ts`, `inventoryService.ts`, `posService.ts`, `partnerService.ts`, `settingsService.ts`) dengan default mock in-memory yang siap ditukar ke REST API + PostgreSQL.
- `src/pages/`: Screen-level pages grouped into `auth/`, `home/`, `pos/`, and `store-management/`.
- `src/components/`: Granular reusable components, top bars (`top-bar/`), and modals (`modal/`), plus shared root components.
- `src/data/` & `src/types/`: Initial seed data (`accounts.ts`, `posData.ts`), TypeScript models (`auth.ts`, `pos.ts`), dan kontrak DTO backend PostgreSQL (`apiDto.ts`).
- `src/utils/posHelpers.ts`: Formatting UI, helper tanggal, generator barcode/UUID, serta re-export kompatibilitas dari `src/domain/`.
- `.agents/`: Module specs, data model docs, and active implementation plans (Bahasa Indonesia).

## Read-Before-Touch Rules
- Read `.agents/pos.md` before editing anything under `src/pages/pos/`, `src/components/pos/`, `src/components/modal/pos/`, or `src/components/top-bar/PosTopBar.tsx`.
- Read `.agents/store-management.md` before editing anything under `src/pages/store-management/`, `src/components/store-management/`, `src/components/modal/store-management/`, or `src/components/top-bar/StoreManagementTopBar.tsx`.
- Read `.agents/data-model.md` before editing `src/context/`, `src/domain/`, `src/services/`, `src/routes/`, `src/data/`, `src/types/`, `src/utils/`, `src/pages/auth/`, or `src/pages/home/`.
- Read `.agents/plans/redesign-products-stock.md` before implementing the 4-section product/stock redesign.
- Read `.agents/ux-guidelines.md` before designing or refactoring layouts, colors, scroll strips, or responsive breakpoints.
- Read `.agents/skills/reusable-ui-components/SKILL.md` before creating or modifying shared reusable UI components under `src/components/`.

## Hard Don'ts
- Never expose HPP (`costPrice` or `internalUnitCost`) anywhere in POS UI (`src/pages/pos/`, `src/components/pos/`, `src/components/modal/pos/`).
- Never reintroduce Piutang / Tempo / DP / Cicilan features.
- Never create, switch, or push Git branches unless explicitly asked by the user.
- Never commit absolute machine paths (e.g., `D:\...`, `C:\...`), `.env` secrets, or AI Studio boilerplate.
- Never create barrel `index.ts` files or place `*Page` screens inside `src/components/`.
- Never add backend servers, databases, or live external API calls unless explicitly requested.
- Never use harsh pure white (`#FFFFFF` / `bg-white`) in UI components (only `@media print` uses `#ffffff` for physical thermal paper).
- Never use `window.alert` or `window.confirm`; always use `useUiFeedback()` (`showToast` / `openConfirmDialog`).

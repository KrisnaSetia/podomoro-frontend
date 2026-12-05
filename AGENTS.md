# AGENTS.md

## Stack
React 19, TypeScript 7, Vite 8, Tailwind CSS v4, Lucide React, Motion. 100% client-side in-memory state via React Context (`StoreContext`); no backend, database, or external API.

## Commands
- Install: `npm install --legacy-peer-deps` (on Windows PowerShell if `npm.ps1` is blocked, use `npm.cmd`)
- Dev server: `npm run dev` (serves on `http://localhost:3000`)
- Type-check: `npm run lint` (or `.\node_modules\.bin\tsc.cmd --noEmit`)
- Build: `npm run build` (or `.\node_modules\.bin\vite.cmd build`)
- Preview: `npm run preview`

## Conventions
- Pages/screens live in `src/pages/<domain>/` and always end with `*Page.tsx` (`LoginPage.tsx`, `PosPage.tsx`, `MasterProductsPage.tsx`, etc.).
- Granular UI components live in `src/components/<domain>/` (`auth/`, `home/`, `top-bar/`, `pos/`, `store-management/<feature>/`, `modal/<domain>/`). Cross-module shared UI (`DateRangeFilterBar`, `ModalShell`, `ProductThumbnail`, `SelectDropdown`, `ToastContainer`) stays directly at `src/components/` root.
- Reusable dropdowns & modals: prefer `@/src/components/SelectDropdown` over raw `<select>` elements and `@/src/components/ModalShell` for standard modal shells (both styled with Tailwind CSS v4 + lightweight `motion/react` animation). See `.agents/skills/reusable-ui-components/SKILL.md` for full reusable component guidelines.
- Imports: always use direct file imports with the `@/src/...` path alias (`@/* -> ./*`). Do NOT create barrel `index.ts` files.
- Styling: Tailwind CSS v4 utility classes preserving the warm-stone & forest-sage palette (`#F6F5F0`, `#FCFBF8`, `#1C342C`, `#506F57`, `#EAF3E7`, `#DFE5DC`). Never use harsh pure white (`#FFFFFF` / `bg-white`) on UI surfaces or inputs — always use `#FCFBF8` (Warm Ivory) for eye comfort.
- Responsiveness & Layout Caps: All UI must work cleanly from `320px` small mobile (`320px` → `360px+` → tablet `640px/768px` → laptop `1024px/1280px` → ultrawide `1536px+`) with explicit `max-w` content caps (`max-w-[1800px]` for POS, `max-w-[1160px]` for Store Management). See `.agents/ux-guidelines.md`.
- User feedback: use `showToast` and `openConfirmDialog` from `useStore()` instead of `window.alert` or `window.confirm`.

## Directory Map
- `src/App.tsx`: Root shell handling auth, active module (`menu` | `pos` | `management`), online/offline toggle, and active POS branch.
- `src/pages/`: Screen-level pages grouped into `auth/`, `home/`, `pos/`, and `store-management/`.
- `src/components/`: Granular reusable components, top bars (`top-bar/`), and modals (`modal/`), plus shared root components (`DateRangeFilterBar`, `ModalShell`, `ProductThumbnail`, `SelectDropdown`, `ToastContainer`).
- `src/context/StoreContext.tsx`: Central in-memory store and business logic (sales, returns/voids, stock, transfers, debt, users).
- `src/data/` & `src/types/`: Initial seed data (`accounts.ts`, `posData.ts`) and TypeScript models (`auth.ts`, `pos.ts`).
- `src/utils/posHelpers.ts`: Pure formatting, pricing, barcode, stock decomposition, and discount calculation helpers.
- `.agents/`: Module specs, data model docs, and active implementation plans (Bahasa Indonesia).

## Read-Before-Touch Rules
- Read `.agents/pos.md` before editing anything under `src/pages/pos/`, `src/components/pos/`, `src/components/modal/pos/`, or `src/components/top-bar/PosTopBar.tsx`.
- Read `.agents/store-management.md` before editing anything under `src/pages/store-management/`, `src/components/store-management/`, `src/components/modal/store-management/`, or `src/components/top-bar/StoreManagementTopBar.tsx`.
- Read `.agents/data-model.md` before editing `src/context/`, `src/data/`, `src/types/`, `src/utils/`, `src/pages/auth/`, or `src/pages/home/`.
- Read `.agents/plans/redesign-products-stock.md` before implementing the 4-section product/stock redesign.
- Read `.agents/ux-guidelines.md` before designing or refactoring layouts, colors, scroll strips, or responsive breakpoints.
- Read `.agents/skills/reusable-ui-components/SKILL.md` before creating or modifying shared reusable UI components under `src/components/`.

## Hard Don'ts
- Never expose HPP (`costPrice` or `internalUnitCost`) anywhere in POS UI (`src/pages/pos/`, `src/components/pos/`, `src/components/modal/pos/`).
- Never create, switch, or push Git branches unless explicitly asked by the user.
- Never commit absolute machine paths (e.g., `D:\...`, `C:\...`), `.env` secrets, or AI Studio boilerplate.
- Never create barrel `index.ts` files or place `*Page` screens inside `src/components/`.
- Never add backend servers, databases, or external API calls unless explicitly requested.
- Never use harsh pure white (`#FFFFFF` / `bg-white`) in UI components (only `@media print` uses `#ffffff` for physical thermal paper).
- Never use `window.alert` or `window.confirm`; always use `StoreContext` toast/confirm helpers.

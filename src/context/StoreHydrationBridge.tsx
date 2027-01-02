import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Loader2 } from 'lucide-react';
import { FullScreenLoader } from '@/src/components/LoadingState';
import { useSession } from '@/src/context/SessionContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { ApiClientError } from '@/src/services/apiClient';
import {
  listUsersApi,
  mapApiStoreToStoreProfile,
  getDeviceAccountsApi,
} from '@/src/services/authService';
import {
  listCustomersApi,
  listSupplierCompaniesApi,
  listSuppliersApi,
} from '@/src/services/partnerService';
import {
  listCategoriesApi,
  listProductsApi,
  normalizeApiProduct,
} from '@/src/services/catalogService';
import {
  listStocksApi,
  listStockMovementsApi,
  listStockTransfersApi,
} from '@/src/services/inventoryService';
import { listTransactionsApi, normalizeTransaction } from '@/src/services/posService';
import {
  fetchStoreApi,
  listBranchesApi,
  listDiscountPresetsApi,
  listReviewFlagsApi,
} from '@/src/services/settingsService';
import { formatCurrentTimestamp } from '@/src/utils/posHelpers';
import type { UserRole, BranchInfo } from '@/src/types/auth';
import type { BranchSettings } from '@/src/types/pos';

async function loadWorkspace(
  role: UserRole,
  cached?: {
    storeProfile: ReturnType<typeof mapApiStoreToStoreProfile>;
    maxCustomAmount: number;
    branches: BranchInfo[];
    users: Awaited<ReturnType<typeof listUsersApi>>;
    discountPresets: Awaited<ReturnType<typeof listDiscountPresetsApi>>;
    supplierCompanies: Awaited<ReturnType<typeof listSupplierCompaniesApi>>;
    suppliers: Awaited<ReturnType<typeof listSuppliersApi>>;
    customers: Awaited<ReturnType<typeof listCustomersApi>>;
    categoryRows: Awaited<ReturnType<typeof listCategoriesApi>>;
  },
  signal?: AbortSignal
) {
  const management = role !== 'kasir';

  // Wave 1: core store, branches (reused from fetchStoreApi for management), categories, products
  const [profile, fallbackBranches, categories, rows] = await Promise.all([
    cached
      ? Promise.resolve(null)
      : management
        ? fetchStoreApi(signal)
        : getDeviceAccountsApi(signal),
    cached?.branches
      ? Promise.resolve(cached.branches)
      : management
        ? Promise.resolve(null)
        : listBranchesApi(signal),
    cached?.categoryRows
      ? Promise.resolve(cached.categoryRows)
      : management
        ? listCategoriesApi(signal)
        : Promise.resolve([]),
    listProductsApi(signal),
  ]);
  const branches =
    fallbackBranches ?? (profile && 'branches' in profile ? profile.branches : []);

  if (signal?.aborted) {
    throw new ApiClientError('Permintaan dibatalkan.', 408, 'ABORTED');
  }

  // Wave 2: stocks, presets, customers, recent transactions
  const [stocks, presets, customers, history] = await Promise.all([
    listStocksApi(undefined, signal),
    cached?.discountPresets
      ? Promise.resolve(cached.discountPresets)
      : listDiscountPresetsApi(signal),
    management
      ? listCustomersApi(signal)
      : (cached?.customers ?? listCustomersApi(signal)),
    listTransactionsApi(undefined, signal),
  ]);

  if (signal?.aborted) {
    throw new ApiClientError('Permintaan dibatalkan.', 408, 'ABORTED');
  }

  // Wave 3 (management only): users, review flags, supplier companies, suppliers
  const [users, flags, companies, suppliers] = management
    ? await Promise.all([
        cached?.users
          ? Promise.resolve(cached.users)
          : role === 'owner'
            ? listUsersApi(signal)
            : Promise.resolve([]),
        listReviewFlagsApi(signal),
        cached?.supplierCompanies
          ? Promise.resolve(cached.supplierCompanies)
          : listSupplierCompaniesApi(signal),
        cached?.suppliers ? Promise.resolve(cached.suppliers) : listSuppliersApi(signal),
      ])
    : [[], [], [], []];

  if (signal?.aborted) {
    throw new ApiClientError('Permintaan dibatalkan.', 408, 'ABORTED');
  }

  // Wave 4 (management only): stock movements & transfers
  const [movements, transfers] = management
    ? await Promise.all([
        listStockMovementsApi(undefined, signal),
        listStockTransfersApi(undefined, signal),
      ])
    : [[], []];
  const products = rows.map((p) => normalizeApiProduct(p, stocks, categories));
  const names = new Map(products.map((p) => [p.id, p.name]));
  const branchNames = new Map(branches.map((b) => [b.id, b.name]));
  const transactions = history.transactions.map((t) => ({
    ...normalizeTransaction(t, customers),
    branchName: branchNames.get(t.branchId),
  }));
  const stockMovements = movements.map((m) => ({
    ...m,
    createdAt: formatCurrentTimestamp(new Date(m.createdAt)),
    deltaBase: Number(m.deltaBase),
    balanceAfterBase: Number(m.balanceAfterBase),
    productName: names.get(m.productId) ?? 'Barang',
  }));
  const stockTransfers = transfers.map((t) => ({
    ...t,
    createdAt: formatCurrentTimestamp(new Date(t.createdAt)),
    qty: Number(t.qty),
    totalBaseUnits: Number(t.totalBaseUnits),
    unitConversion: Number(t.unitConversion),
    productName: names.get(t.productId) ?? 'Barang',
    fromBranchName: branchNames.get(t.fromBranchId),
    toBranchName: branchNames.get(t.toBranchId),
  }));
  const branchSettings: Record<string, BranchSettings> = {};
  for (const branch of branches as (BranchInfo & Partial<BranchSettings>)[]) {
    branchSettings[branch.id] = {
      receiptPaperSize: branch.receiptPaperSize ?? '58mm',
      receiptHeaderNote: branch.receiptHeaderNote ?? '',
      receiptFooterNote: branch.receiptFooterNote ?? '',
      printerConnected: true,
      scannerConnected: true,
    };
  }
  return {
    storeProfile: profile ? mapApiStoreToStoreProfile(profile.store) : cached!.storeProfile,
    branches,
    users,
    discountPresets: presets,
    activeBranches: branches.filter((b) => b.isActive),
    maxCustomAmount: Number(profile?.store.maxCustomAmount ?? cached?.maxCustomAmount ?? 50000),
    reviewFlags: flags,
    branchSettings,
    supplierCompanies: companies,
    suppliers,
    customers,
    categoryRows: categories,
    categories: management
      ? categories.map((c) => c.name)
      : Array.from(new Set(products.map((p) => p.category))),
    products,
    stockMovements,
    stockTransfers,
    transactions,
    historyCursor: history.nextCursor,
  };
}

type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;
const empty: Workspace = {
  storeProfile: { storeName: 'PurnaKas', storeId: '', ownerName: '', ownerEmail: '' },
  branches: [],
  activeBranches: [],
  users: [],
  discountPresets: [],
  maxCustomAmount: 50000,
  reviewFlags: [],
  branchSettings: {},
  supplierCompanies: [],
  suppliers: [],
  customers: [],
  categoryRows: [],
  categories: [],
  products: [],
  stockMovements: [],
  stockTransfers: [],
  transactions: [],
  historyCursor: null,
};

function readSnapshot(key: string): Workspace | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : 'Permintaan gagal. Coba lagi.';
}

function useWorkspaceState(scope: string) {
  const { currentUser, isOnline } = useSession();
  const { showToast } = useUiFeedback();
  const [local, setLocal] = useState<Record<string, Partial<BranchSettings>>>(() => {
    try {
      return JSON.parse(localStorage.getItem('devices:' + scope) ?? '{}');
    } catch {
      return {};
    }
  });
  const key = 'purnakas_snapshot_v1:' + scope;
  const [data, setData] = useState<Workspace | null>(() => (scope ? readSnapshot(key) : empty));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  const activeController = useRef<AbortController | null>(null);
  const refresh = useCallback(
    async (cached?: Workspace) => {
      if (!scope || !currentUser || !isOnline) return;
      activeController.current?.abort();
      const controller = new AbortController();
      activeController.current = controller;
      const run = ++generation.current;
      setLoading(true);
      try {
        const next = await loadWorkspace(currentUser.role, cached, controller.signal);
        if (controller.signal.aborted || generation.current !== run) return;
        if (next.storeProfile.storeId !== currentUser.storeId)
          throw new Error('Toko aktif berubah. Silakan masuk kembali.');
        setData(next);
        setError('');
        document.title = next.storeProfile.storeName + ' · PurnaKas';
        try {
          sessionStorage.setItem(key, JSON.stringify(next));
        } catch {
          sessionStorage.removeItem(key);
        }
      } catch (e) {
        if (controller.signal.aborted || generation.current !== run) return;
        setError(errorMessage(e));
        showToast('error', errorMessage(e), 'Data toko belum diperbarui');
      } finally {
        if (activeController.current === controller) {
          activeController.current = null;
          setLoading(false);
        }
      }
    },
    [scope, currentUser, isOnline, key, showToast]
  );

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    return () => {
      window.clearTimeout(initial);
      generation.current++;
      activeController.current?.abort();
      activeController.current = null;
    };
  }, [refresh]);

  const busy = useRef(false);
  async function mutate<T>(operation: () => Promise<T>, salesOnly = false) {
    if (busy.current) throw new Error('Masih menyimpan perubahan. Tunggu sebentar.');
    if (!isOnline) throw new Error('Aksi ini memerlukan koneksi online.');
    busy.current = true;
    try {
      const result = await operation();
      await refresh(salesOnly ? (data ?? undefined) : undefined);
      return result;
    } finally {
      busy.current = false;
    }
  }

  async function save<T extends object>(
    operation: () => Promise<T>
  ): Promise<Partial<T> & { ok: boolean; error?: string; status?: number }> {
    try {
      return { ...(await mutate(operation)), ok: true };
    } catch (e) {
      return {
        ok: false,
        error: errorMessage(e),
        status: e instanceof ApiClientError ? e.status : undefined,
      } as Partial<T> & { ok: boolean; error?: string; status?: number };
    }
  }

  async function run<T>(operation: () => Promise<T>) {
    try {
      return (await mutate(operation)) ?? true;
    } catch (e) {
      showToast('error', errorMessage(e));
      return false as const;
    }
  }
  return {
    scope,
    local,
    setLocal,
    data: data ?? empty,
    ready: Boolean(data),
    loading,
    error,
    refresh,
    mutate,
    save,
    run,
  };
}

const WorkspaceContext = createContext<ReturnType<typeof useWorkspaceState> | null>(null);
export function useWorkspace() {
  const state = useContext(WorkspaceContext);
  if (!state) throw new Error('StoreProvider tidak ditemukan.');
  return state;
}

export function StoreHydrationBridge({ children, scope }: { children: ReactNode; scope: string }) {
  const state = useWorkspaceState(scope);
  const { isOnline, logoutAccount } = useSession();
  if (!state.ready) {
    const isBlocked = Boolean(state.error) || !isOnline;
    return (
      <FullScreenLoader
        isError={isBlocked}
        title={
          state.error
            ? 'Gagal memuat data toko'
            : isOnline
              ? 'Menyiapkan ruang kerja toko...'
              : 'Data toko belum tersedia'
        }
        subtitle={
          state.error ||
          (isOnline
            ? 'Mengambil data cabang, katalog produk, dan transaksi terbaru.'
            : 'Perangkat sedang offline dan belum menyimpan salinan data toko.')
        }
        actions={
          isBlocked ? (
            <>
              <button
                type="button"
                className="min-h-[40px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] px-4 py-2 text-xs font-bold text-[#FCFBF8] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
                disabled={state.loading}
                onClick={() => void state.refresh()}
              >
                {state.loading && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{state.loading ? 'Memuat...' : 'Coba lagi'}</span>
              </button>
              <button
                type="button"
                onClick={logoutAccount}
                className="min-h-[40px] rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] px-4 py-2 text-xs font-semibold text-[#435B4D] cursor-pointer transition-colors"
              >
                Keluar
              </button>
            </>
          ) : undefined
        }
      />
    );
  }
  return <WorkspaceContext.Provider value={state}>{children}</WorkspaceContext.Provider>;
}

import type { BranchId, BranchInfo, UserAccount } from '@/src/types/auth';
import type { StoreProfile } from '@/src/types/pos';

export const DEMO_STORE_ID = 'demo-podomoro';

export const PLATFORM_INFO = {
  name: 'PurnaKas',
  tagline: 'Sistem Kasir & Manajemen Toko Multi-Cabang',
} as const;

export const INITIAL_STORE_PROFILE: StoreProfile = {
  storeId: DEMO_STORE_ID,
  storeName: 'PODOMORO TK',
  logoUrl: '',
  ownerName: 'Ahmad Fauzi',
  ownerEmail: 'ahmad@podomorotk.id',
  ownerPhone: '+62 812-8800-1122',
};

export const STORE_INFO = {
  name: INITIAL_STORE_PROFILE.storeName,
} as const;

export const BRANCHES: BranchInfo[] = [
  {
    id: 'C1',
    code: 'C1',
    shortCode: 'C1',
    name: 'Cabang 1 - Bantargebang',
    city: 'Bantargebang',
    address: 'Jl. Raya Narogong KM 11, Bantargebang',
    phone: '+62 812-1000-0001',
    isMainBranch: true,
    isActive: true,
  },
  {
    id: 'C2',
    code: 'C2',
    shortCode: 'C2',
    name: 'Cabang 2 - Cikarang',
    city: 'Cikarang',
    address: 'Jl. Raya Industri Jababeka No. 48, Cikarang',
    phone: '+62 812-1000-0002',
    isMainBranch: false,
    isActive: true,
  },
  {
    id: 'C3',
    code: 'C3',
    shortCode: 'C3',
    name: 'Cabang 3 - Bekasi',
    city: 'Bekasi',
    address: 'Jl. Cut Mutia Raya No. 21, Bekasi Timur',
    phone: '+62 812-1000-0003',
    isMainBranch: false,
    isActive: true,
  },
];

export const BRANCH_MAP: Record<string, BranchInfo> = {
  C1: BRANCHES[0],
  C2: BRANCHES[1],
  C3: BRANCHES[2],
};

export function getBranchById(
  branchId: BranchId,
  branchList?: BranchInfo[]
): BranchInfo {
  const fromList = branchList?.find((b) => b.id === branchId);
  if (fromList) return fromList;
  if (!branchList) {
    const fromSeed = BRANCH_MAP[branchId];
    if (fromSeed) return fromSeed;
  }
  return {
    id: branchId,
    code: branchId,
    shortCode: branchId,
    name: branchId,
    address: '-',
    isActive: true,
  };
}

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-ahmad',
    storeId: DEMO_STORE_ID,
    username: 'ahmad',
    email: 'ahmad@podomorotk.id',
    name: 'Ahmad',
    fullName: 'Ahmad Fauzi',
    role: 'owner',
    branchId: null,
    pin: '123456',
    demoLabel: 'Owner PODOMORO TK',
    isActive: true,
  },
  {
    id: 'usr-dewi',
    storeId: DEMO_STORE_ID,
    username: 'dewi',
    name: 'Dewi',
    fullName: 'Dewi Lestari',
    role: 'admin',
    branchId: null,
    pin: '1111',
    demoLabel: 'Admin Pusat',
    isActive: true,
  },
  {
    id: 'usr-budi',
    storeId: DEMO_STORE_ID,
    username: 'budi',
    name: 'Budi',
    fullName: 'Budi Santoso',
    role: 'kasir',
    branchId: 'C1',
    pin: '1234',
    demoLabel: 'Kasir Cabang 1',
    isActive: true,
  },
  {
    id: 'usr-siti',
    storeId: DEMO_STORE_ID,
    username: 'siti',
    name: 'Siti',
    fullName: 'Siti Rahmawati',
    role: 'kasir',
    branchId: 'C2',
    pin: '2222',
    demoLabel: 'Kasir Cabang 2',
    isActive: true,
  },
  {
    id: 'usr-joko',
    storeId: DEMO_STORE_ID,
    username: 'joko',
    name: 'Joko',
    fullName: 'Joko Prasetyo',
    role: 'kasir',
    branchId: 'C3',
    pin: '3333',
    demoLabel: 'Kasir Cabang 3',
    isActive: true,
  },
];

import type { BranchId, BranchInfo, UserAccount } from '../types/auth';

export const STORE_INFO = {
  name: 'PODOMORO TK',
} as const;

export const BRANCHES: BranchInfo[] = [
  {
    id: 'C1',
    shortCode: 'C1',
    name: 'Cabang 1 - Bantargebang',
    city: 'Bantargebang',
    address: 'Jl. Raya Narogong KM 11, Bantargebang',
  },
  {
    id: 'C2',
    shortCode: 'C2',
    name: 'Cabang 2 - Cikarang',
    city: 'Cikarang',
    address: 'Jl. Raya Industri Jababeka No. 48, Cikarang',
  },
  {
    id: 'C3',
    shortCode: 'C3',
    name: 'Cabang 3 - Bekasi',
    city: 'Bekasi',
    address: 'Jl. Cut Mutia Raya No. 21, Bekasi Timur',
  },
];

export const BRANCH_MAP: Record<BranchId, BranchInfo> = {
  C1: BRANCHES[0],
  C2: BRANCHES[1],
  C3: BRANCHES[2],
};

export function getBranchById(branchId: BranchId): BranchInfo {
  return BRANCH_MAP[branchId];
}

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-ahmad',
    username: 'ahmad',
    password: '123456',
    name: 'Ahmad',
    fullName: 'Ahmad Fauzi',
    role: 'admin',
    branchId: null,
    pin: '123456',
    demoLabel: 'Admin Pusat',
    isActive: true,
  },
  {
    id: 'usr-budi',
    username: 'budi',
    password: '123456',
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
    username: 'siti',
    password: '123456',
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
    username: 'joko',
    password: '123456',
    name: 'Joko',
    fullName: 'Joko Prasetyo',
    role: 'kasir',
    branchId: 'C3',
    pin: '3333',
    demoLabel: 'Kasir Cabang 3',
    isActive: true,
  },
];

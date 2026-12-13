export type UserRole = 'admin' | 'kasir';

export type BranchId = string;

export interface BranchInfo {
  id: BranchId;
  code: string;
  shortCode: string;
  name: string;
  city?: string;
  address: string;
  phone?: string;
  isMainBranch?: boolean;
  isActive: boolean;
}

export interface UserAccount {
  id: string;
  storeId: string;
  username: string;
  email?: string;
  password: string;
  name: string;
  fullName: string;
  role: UserRole;
  branchId: BranchId | null; // null = Pusat / Semua Cabang (Admin)
  pin: string;
  demoLabel: string;
  isActive: boolean;
}

export type ActiveModule = 'menu' | 'pos' | 'management';

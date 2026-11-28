export type UserRole = 'admin' | 'kasir';

export type BranchId = 'C1' | 'C2' | 'C3';

export interface BranchInfo {
  id: BranchId;
  shortCode: BranchId;
  name: string;
  city: string;
  address: string;
}

export interface UserAccount {
  id: string;
  username: string;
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

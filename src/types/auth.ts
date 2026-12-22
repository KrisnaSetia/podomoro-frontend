export type UserRole = 'owner' | 'admin' | 'kasir';

export type DeviceType = 'owner_personal' | 'branch_pos';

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
  authUserId?: string;
  username: string;
  email?: string;
  password?: string;
  name: string;
  fullName: string;
  role: UserRole;
  branchId: BranchId | null; // null = Pusat / Semua Cabang (Owner & Admin)
  pin: string;
  demoLabel: string;
  isActive: boolean;
}

export interface BoundDevice {
  id: string;
  storeId: string;
  branchId: BranchId;
  deviceType: DeviceType;
  name: string;
  boundAt: string;
  lastActiveAt: string;
  boundByLabel: string;
  activeUserId?: string | null;
  activeUserName?: string | null;
  revokedAt?: string | null;
}

export interface DeviceActivationCode {
  id: string;
  code: string;
  storeId: string;
  branchId: BranchId;
  deviceLabel?: string;
  createdAt: number;
  expiresAt: number;
  createdByName: string;
  usedAt: number | null;
  usedByDeviceId?: string | null;
}

export interface LocalDeviceBinding {
  deviceId: string;
  storeId: string;
  branchId: BranchId;
  deviceType: DeviceType;
  deviceName: string;
  boundAt: string;
}

export interface PosBranchLock {
  storeId: string;
  branchId: BranchId;
  userId: string;
  userName: string;
  userRole: UserRole;
  deviceId: string;
  deviceName: string;
  tabId: string;
  startedAt: number;
  lastHeartbeatAt: number;
}

export type ActiveModule = 'menu' | 'pos' | 'management';

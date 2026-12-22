import type {
  BranchId,
  DeviceActivationCode,
  DeviceType,
  PosBranchLock,
  UserAccount,
  UserRole,
} from '@/src/types/auth';

export const POS_LOCK_STALE_MS = 45_000;
export const ACTIVATION_CODE_TTL_MS = 10 * 60 * 1000;
export const OWNER_PERSONAL_DEVICE_LIMIT = 2;

export function getRoleLabel(role: UserRole): string {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  return 'Kasir';
}

export function canAccessManagement(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canAccessSettings(role: UserRole): boolean {
  return role === 'owner';
}

export function canSwitchPosBranch(role: UserRole): boolean {
  return role === 'owner';
}

export function hasUnlimitedDiscount(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canAccountLoginOnBranchDevice(
  account: UserAccount,
  storeId: string,
  branchId: BranchId,
  deviceType: DeviceType = 'branch_pos'
): boolean {
  if (!account.isActive || account.storeId !== storeId) {
    return false;
  }
  if (deviceType === 'owner_personal') {
    return account.role === 'owner';
  }
  if (account.role === 'owner' || account.role === 'admin') {
    return true;
  }
  return account.branchId === branchId;
}

export function isActivationCodeValid(
  code: DeviceActivationCode,
  now: number = Date.now()
): { ok: boolean; reason?: 'used' | 'expired' } {
  if (code.usedAt !== null) {
    return { ok: false, reason: 'used' };
  }
  if (now > code.expiresAt) {
    return { ok: false, reason: 'expired' };
  }
  return { ok: true };
}

export function isPosLockBlocking(
  lock: PosBranchLock | undefined,
  currentTabId: string,
  now: number = Date.now(),
  staleMs: number = POS_LOCK_STALE_MS
): boolean {
  if (!lock) return false;
  if (now - lock.lastHeartbeatAt > staleMs) return false;
  return lock.tabId !== currentTabId;
}

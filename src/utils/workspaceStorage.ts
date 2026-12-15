export const WORKSPACE_STORAGE_KEYS = {
  SESSION: 'purnakas_session_v1',
  ACTIVE_STORE_ID: 'purnakas_active_store_id_v1',
  SETTINGS_WORKSPACES: 'purnakas_settings_workspaces_v1',
  ALL_USERS: 'purnakas_users_v1',
  PARTNERS: 'purnakas_partners_v1',
  CATALOG: 'purnakas_catalog_v1',
  INVENTORY: 'purnakas_inventory_v1',
  SALES: 'purnakas_sales_v1',
} as const;

export interface PersistedSessionData {
  userId: string | null;
  storeId: string | null;
  activePosBranchId: string;
  isOnline: boolean;
}

export function readLocalJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan bila quota penuh atau mode private ketat
  }
}

export function readLocalString(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalString(key: string, value: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Abaikan bila storage tidak tersedia
  }
}

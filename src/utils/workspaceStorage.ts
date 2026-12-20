export const WORKSPACE_STORAGE_KEYS = {
  SESSION: 'purnakas_session_v1',
  ACTIVE_STORE_ID: 'purnakas_active_store_id_v1',
  SETTINGS_WORKSPACES: 'purnakas_settings_workspaces_v1',
  ALL_USERS: 'purnakas_users_v1',
  PARTNERS: 'purnakas_partners_v1',
  CATALOG: 'purnakas_catalog_v1',
  INVENTORY: 'purnakas_inventory_v1',
  SALES: 'purnakas_sales_v1',
  DEVICE_BINDING: 'purnakas_device_binding_v1',
  DEVICES: 'purnakas_devices_v1',
  ACTIVATION_CODES: 'purnakas_activation_codes_v1',
  POS_LOCKS: 'purnakas_pos_locks_v1',
} as const;

export const SYNC_CHANNEL_NAME = 'purnakas_sync_v1';
const TAB_ID_SESSION_KEY = 'purnakas_tab_id_v1';

export type WorkspaceSyncTopic =
  | 'devices'
  | 'activation_codes'
  | 'pos_locks'
  | 'users';

export interface PersistedSessionData {
  userId: string | null;
  storeId: string | null;
  activePosBranchId: string;
  isOnline: boolean;
}

export function getOrCreateTabId(): string {
  if (typeof window === 'undefined') return 'tab-ssr';
  try {
    const existing = window.sessionStorage.getItem(TAB_ID_SESSION_KEY);
    if (existing) return existing;
    const generated = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(TAB_ID_SESSION_KEY, generated);
    return generated;
  } catch {
    return `tab-${Date.now()}`;
  }
}

export function broadcastWorkspaceSync(topic: WorkspaceSyncTopic): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return;
  }
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage({ topic, ts: Date.now() });
    channel.close();
  } catch {
    // Abaikan bila BroadcastChannel tidak didukung
  }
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

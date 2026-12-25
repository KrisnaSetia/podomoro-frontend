import { DEMO_ACCOUNTS } from "@/src/data/accounts";
import {
  apiRequest,
  setAuthToken,
  setDeviceToken,
} from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type {
  BoundDevice,
  BranchId,
  BranchInfo,
  DeviceActivationCode,
  DeviceType,
  UserAccount,
  UserRole,
} from "@/src/types/auth";
import type { StoreProfile } from "@/src/types/pos";

// ============================================================================
// Tipe Request & Response API Milestone 2 (sesuai kontrak podomoro-be)
// ============================================================================

export interface ApiUserPayload {
  id: string;
  storeId: string;
  authUserId?: string | null;
  username: string;
  email?: string | null;
  fullName: string;
  name?: string;
  role: UserRole;
  branchId: BranchId | null;
  isActive: boolean;
}

export interface ApiStorePayload {
  id?: string;
  storeId?: string;
  storeName: string;
  logoUrl?: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string | null;
}

export interface RegisterStoreInput {
  username: string;
  pin: string; // wajib 4-6 digit angka
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  storeName: string;
  logoUrl?: string;
  deviceType?: DeviceType;
  deviceName?: string;
  branches: Array<{
    name: string;
    code?: string;
    address: string;
    phone?: string;
  }>;
}

export interface RegisterStoreResponse {
  store: ApiStorePayload;
  branches: BranchInfo[];
  owner: ApiUserPayload;
  device: BoundDevice;
  deviceToken: string;
  appToken: string;
}

export interface OwnerContextResponse {
  store: ApiStorePayload;
  branches: BranchInfo[];
  owner: ApiUserPayload;
  ownerPersonalDevicesActive: number;
  ownerPersonalDevicesLimit: number;
}

export interface BindOwnerDeviceInput {
  branchId: string;
  deviceType?: DeviceType;
  deviceName?: string;
}

export interface BindOwnerDeviceResponse {
  device: BoundDevice;
  deviceToken: string;
}

export interface ActivateDeviceInput {
  code: string;
  deviceName?: string;
}

export interface ActivateDeviceResponse {
  device: BoundDevice;
  deviceToken: string;
  store: ApiStorePayload;
  branch: BranchInfo;
}

export interface DeviceAccountOption {
  id: string;
  username: string;
  role: UserRole;
}

export interface DeviceAccountsResponse {
  store: ApiStorePayload;
  branch: BranchInfo;
  device: BoundDevice;
  accounts: DeviceAccountOption[];
}

export interface AccountLoginInput {
  username: string;
  pin: string;
}

export interface AccountLoginResponse {
  appToken: string;
  user: ApiUserPayload;
  device: BoundDevice;
}

export interface VerifyPinResponse {
  verified: boolean;
  actor: {
    id: string;
    fullName: string;
    role: UserRole;
  };
}

export interface ListDevicesResponse {
  devices: BoundDevice[];
  ownerPersonalDevicesActive: number;
  ownerPersonalDevicesLimit: number;
}

export interface CreateUserInput {
  storeId?: string;
  fullName: string;
  username: string;
  password?: string;
  role: UserRole;
  branchId: BranchId | null;
  pin: string;
}

export interface UpdateUserInput {
  fullName?: string;
  role?: "admin" | "kasir";
  branchId?: BranchId | null;
  pin?: string;
}

// ============================================================================
// Mapper DTO Backend -> Model Frontend
// ============================================================================

export function mapApiUserToUserAccount(u: ApiUserPayload): UserAccount {
  const firstName =
    u.name?.trim() || u.fullName.trim().split(" ")[0] || u.fullName;
  return {
    id: u.id,
    storeId: u.storeId,
    authUserId: u.authUserId ?? undefined,
    username: u.username,
    email: u.email ?? undefined,
    name: firstName,
    fullName: u.fullName,
    role: u.role,
    branchId: u.branchId ?? null,
    pin: "", // Backend tidak pernah mengirim PIN/hash ke client
    demoLabel:
      u.role === "owner"
        ? "Owner Toko"
        : u.role === "admin"
          ? "Admin"
          : "Kasir",
    isActive: u.isActive,
  };
}

export function mapApiStoreToStoreProfile(s: ApiStorePayload): StoreProfile {
  return {
    storeId: s.storeId ?? s.id ?? "",
    storeName: s.storeName,
    logoUrl: s.logoUrl ?? undefined,
    ownerName: s.ownerName,
    ownerEmail: s.ownerEmail,
    ownerPhone: s.ownerPhone ?? undefined,
  };
}

// ============================================================================
// Endpoint Onboarding, Auth & Device Binding
// ============================================================================

export async function registerStoreApi(
  input: RegisterStoreInput,
): Promise<RegisterStoreResponse> {
  const res = await apiRequest<RegisterStoreResponse>(
    API_ENDPOINTS.stores.register,
    {
      method: "POST",
      authMode: "supabase",
      body: input,
    },
  );
  setDeviceToken(res.deviceToken);
  setAuthToken(res.appToken);
  return res;
}

export async function getOwnerContextApi(): Promise<OwnerContextResponse> {
  return apiRequest<OwnerContextResponse>(API_ENDPOINTS.auth.ownerContext, {
    method: "GET",
    authMode: "supabase",
  });
}

export async function bindOwnerDeviceApi(
  input: BindOwnerDeviceInput,
): Promise<BindOwnerDeviceResponse> {
  const res = await apiRequest<BindOwnerDeviceResponse>(
    API_ENDPOINTS.devices.bindOwner,
    {
      method: "POST",
      authMode: "supabase",
      body: input,
    },
  );
  setDeviceToken(res.deviceToken);
  return res;
}

export async function activateDeviceApi(
  input: ActivateDeviceInput,
): Promise<ActivateDeviceResponse> {
  const res = await apiRequest<ActivateDeviceResponse>(
    API_ENDPOINTS.devices.activate,
    {
      method: "POST",
      authMode: "none",
      body: input,
    },
  );
  setDeviceToken(res.deviceToken);
  return res;
}

export async function getDeviceAccountsApi(): Promise<DeviceAccountsResponse> {
  return apiRequest<DeviceAccountsResponse>(API_ENDPOINTS.devices.meAccounts, {
    method: "GET",
    authMode: "device",
  });
}

export async function accountLoginApi(
  input: AccountLoginInput,
): Promise<{ appToken: string; user: UserAccount; device: BoundDevice }> {
  const res = await apiRequest<AccountLoginResponse>(
    API_ENDPOINTS.auth.accountLogin,
    {
      method: "POST",
      authMode: "device",
      body: {
        username: input.username.trim().toLowerCase(),
        pin: input.pin.replace(/\D/g, ""),
      },
    },
  );
  setAuthToken(res.appToken);
  return {
    appToken: res.appToken,
    user: mapApiUserToUserAccount(res.user),
    device: res.device,
  };
}

export async function verifyPinApi(
  pin: string,
  branchId?: string,
): Promise<VerifyPinResponse> {
  return apiRequest<VerifyPinResponse>(API_ENDPOINTS.auth.verifyPin, {
    method: "POST",
    authMode: "app",
    body: {
      pin: pin.replace(/\D/g, ""),
      ...(branchId ? { branchId } : {}),
    },
  });
}

export async function logoutApi(): Promise<void> {
  try {
    await apiRequest<{ loggedOut: boolean }>(API_ENDPOINTS.auth.logout, {
      method: "POST",
      authMode: "app",
    });
  } finally {
    // Hanya bersihkan App JWT — jangan hapus deviceToken!
    setAuthToken(null);
  }
}

// ============================================================================
// Endpoint Manajemen Perangkat & Kode Aktivasi (Khusus Owner)
// ============================================================================

export async function listDevicesApi(params?: {
  branchId?: string;
  deviceType?: DeviceType;
}): Promise<ListDevicesResponse> {
  return apiRequest<ListDevicesResponse>(API_ENDPOINTS.devices.list, {
    method: "GET",
    authMode: "app",
    query: params,
  });
}

export async function revokeDeviceApi(
  deviceId: string,
): Promise<{ revoked: boolean; deviceId: string }> {
  return apiRequest<{ revoked: boolean; deviceId: string }>(
    API_ENDPOINTS.devices.revoke(deviceId),
    {
      method: "POST",
      authMode: "app",
    },
  );
}

export async function listActivationCodesApi(): Promise<
  DeviceActivationCode[]
> {
  const res = await apiRequest<{ codes: DeviceActivationCode[] }>(
    API_ENDPOINTS.devices.activationCodes,
    {
      method: "GET",
      authMode: "app",
    },
  );
  return res.codes;
}

export async function createActivationCodeApi(input: {
  branchId: string;
  deviceLabel?: string;
}): Promise<DeviceActivationCode> {
  const res = await apiRequest<{ code: DeviceActivationCode }>(
    API_ENDPOINTS.devices.activationCodes,
    {
      method: "POST",
      authMode: "app",
      body: input,
    },
  );
  return res.code;
}

export async function deleteActivationCodeApi(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.devices.activationCodeById(id),
    {
      method: "DELETE",
      authMode: "app",
    },
  );
}

// ============================================================================
// Endpoint CRUD Users (Khusus Owner)
// ============================================================================

export async function listUsersApi(): Promise<UserAccount[]> {
  const res = await apiRequest<{ users: ApiUserPayload[] }>(
    API_ENDPOINTS.users.list,
    {
      method: "GET",
      authMode: "app",
    },
  );
  return res.users.map(mapApiUserToUserAccount);
}

export async function createUserApi(input: {
  fullName: string;
  username: string;
  role: "admin" | "kasir";
  branchId: string | null;
  pin: string;
}): Promise<UserAccount> {
  const res = await apiRequest<{ user: ApiUserPayload }>(
    API_ENDPOINTS.users.list,
    {
      method: "POST",
      authMode: "app",
      body: {
        fullName: input.fullName.trim(),
        username: input.username.trim().toLowerCase(),
        role: input.role,
        branchId: input.role === "admin" ? null : input.branchId,
        pin: input.pin.replace(/\D/g, ""),
      },
    },
  );
  return mapApiUserToUserAccount(res.user);
}

export async function updateUserApi(
  userId: string,
  input: UpdateUserInput,
): Promise<UserAccount> {
  const res = await apiRequest<{ user: ApiUserPayload }>(
    API_ENDPOINTS.users.byId(userId),
    {
      method: "PATCH",
      authMode: "app",
      body: input,
    },
  );
  return mapApiUserToUserAccount(res.user);
}

export async function toggleUserActiveApi(
  userId: string,
): Promise<UserAccount> {
  const res = await apiRequest<{ user: ApiUserPayload }>(
    API_ENDPOINTS.users.toggleActive(userId),
    {
      method: "PATCH",
      authMode: "app",
    },
  );
  return mapApiUserToUserAccount(res.user);
}

export async function deleteUserApi(userId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(API_ENDPOINTS.users.byId(userId), {
    method: "DELETE",
    authMode: "app",
  });
}

// ============================================================================
// Facade Kompatibilitas Sementara (akan dihapus setelah SettingsContext M4)
// ============================================================================

export const authService = {
  getInitialUsers: (): UserAccount[] => DEMO_ACCOUNTS,

  async createUser(
    input: CreateUserInput,
    _currentUsers: UserAccount[],
  ): Promise<{ ok: boolean; error?: string; user?: UserAccount }> {
    try {
      const user = await createUserApi({
        fullName: input.fullName,
        username: input.username,
        role: input.role === "owner" ? "admin" : input.role,
        branchId: input.branchId,
        pin: input.pin,
      });
      return { ok: true, user };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal membuat akun.",
      };
    }
  },

  async toggleUserActive(
    userId: string,
    currentUsers: UserAccount[],
  ): Promise<{ ok: boolean; error?: string; users?: UserAccount[] }> {
    try {
      const updated = await toggleUserActiveApi(userId);
      return {
        ok: true,
        users: currentUsers.map((u) => (u.id === userId ? updated : u)),
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Gagal mengubah status akun.",
      };
    }
  },

  // TODO(transisi M5): ganti seluruh pemanggil sinkron ini dengan verifyPinApi()
  findActiveUserByPin(
    users: UserAccount[],
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null,
  ): UserAccount | null {
    const cleaned = pin.replace(/\D/g, "");
    if (cleaned.length < 4) return null;
    if (loggedInUser) {
      const liveLoggedIn = users.find(
        (u) => u.id === loggedInUser.id && u.isActive,
      );
      if (liveLoggedIn && liveLoggedIn.pin === cleaned) return liveLoggedIn;
      const supervisorMatch = users.find(
        (u) =>
          u.isActive &&
          (u.role === "owner" || u.role === "admin") &&
          u.pin === cleaned,
      );
      return supervisorMatch ?? null;
    }
    return (
      users.find(
        (u) =>
          u.isActive &&
          u.pin === cleaned &&
          (u.branchId === null || !branchId || u.branchId === branchId),
      ) ?? null
    );
  },
};

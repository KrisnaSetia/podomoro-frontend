import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { BranchId, PosBranchLock } from "@/src/types/auth";

interface ApiPosLockPayload {
  storeId?: string;
  branchId: BranchId;
  userId: string;
  userName: string;
  userRole: PosBranchLock["userRole"];
  deviceId: string;
  deviceName?: string;
  startedAt?: number | string;
  lockedAt?: number | string;
  lastHeartbeatAt?: number | string;
}

function toEpochMs(value: number | string | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }
  return Date.now();
}

function normalizePosLock(raw: ApiPosLockPayload): PosBranchLock {
  return {
    storeId: raw.storeId ?? "",
    branchId: raw.branchId,
    userId: raw.userId,
    userName: raw.userName,
    userRole: raw.userRole,
    deviceId: raw.deviceId,
    deviceName: raw.deviceName ?? "Perangkat POS",
    tabId: "",
    startedAt: toEpochMs(raw.startedAt ?? raw.lockedAt),
    lastHeartbeatAt: toEpochMs(raw.lastHeartbeatAt ?? raw.lockedAt),
  };
}

export async function listPosLocksApi(): Promise<PosBranchLock[]> {
  const res = await apiRequest<{ locks: ApiPosLockPayload[] }>(
    API_ENDPOINTS.pos.locks,
    {
      method: "GET",
      authMode: "app",
    },
  );
  return (res.locks ?? []).map(normalizePosLock);
}

export async function acquirePosLockApi(
  branchId: BranchId,
): Promise<PosBranchLock> {
  const res = await apiRequest<{ lock: ApiPosLockPayload }>(
    API_ENDPOINTS.pos.acquireLock,
    {
      method: "POST",
      authMode: "app",
      body: { branchId },
    },
  );
  return normalizePosLock(res.lock);
}

export async function heartbeatPosLockApi(
  branchId: BranchId,
): Promise<PosBranchLock> {
  const res = await apiRequest<{ lock: ApiPosLockPayload }>(
    API_ENDPOINTS.pos.heartbeatLock,
    {
      method: "POST",
      authMode: "app",
      body: { branchId },
    },
  );
  return normalizePosLock(res.lock);
}

export async function releasePosLockApi(branchId?: BranchId): Promise<void> {
  await apiRequest<{ released: boolean }>(API_ENDPOINTS.pos.releaseLock, {
    method: "POST",
    authMode: "app",
    body: branchId ? { branchId } : {},
  });
}

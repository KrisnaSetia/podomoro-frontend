import { DEMO_ACCOUNTS, DEMO_STORE_ID } from '@/src/data/accounts';
import {
  apiRequest,
  DATA_SOURCE_MODE,
  setAuthToken,
} from '@/src/services/apiClient';
import { API_ENDPOINTS } from '@/src/services/endpoints';
import type { BranchId, UserAccount, UserRole } from '@/src/types/auth';

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResult {
  ok: boolean;
  user?: UserAccount;
  token?: string;
  error?: string;
}

export interface CreateUserInput {
  storeId?: string;
  fullName: string;
  username: string;
  password: string;
  role: UserRole;
  branchId: BranchId | null;
  pin: string;
}

export interface IAuthService {
  getInitialUsers: () => UserAccount[];
  login: (
    credentials: LoginCredentials,
    currentUsers?: UserAccount[]
  ) => Promise<LoginResult>;
  logout: () => Promise<void>;
  findActiveUserByPin: (
    users: UserAccount[],
    pin: string,
    branchId?: BranchId,
    loggedInUser?: UserAccount | null
  ) => UserAccount | null;
  createUser: (
    input: CreateUserInput,
    currentUsers: UserAccount[]
  ) => Promise<{ ok: boolean; error?: string; user?: UserAccount }>;
  toggleUserActive: (
    userId: string,
    currentUsers: UserAccount[]
  ) => Promise<{ ok: boolean; error?: string; users?: UserAccount[] }>;
}

const mockAuthService: IAuthService = {
  getInitialUsers: () => DEMO_ACCOUNTS,

  async login(credentials, currentUsers = DEMO_ACCOUNTS) {
    const trimmedUsername = credentials.username.trim().toLowerCase();
    if (!trimmedUsername || !credentials.password) {
      return { ok: false, error: 'Username dan password wajib diisi.' };
    }

    const matched = currentUsers.find(
      (u) =>
        u.username.toLowerCase() === trimmedUsername &&
        u.password === credentials.password
    );
    if (!matched) {
      return {
        ok: false,
        error: 'Username atau password salah. Silakan periksa kembali.',
      };
    }
    if (!matched.isActive) {
      return {
        ok: false,
        error:
          'Akun ini sedang dinonaktifkan oleh Admin. Hubungi pemilik toko.',
      };
    }
    return { ok: true, user: matched };
  },

  async logout() {
    setAuthToken(null);
  },

  findActiveUserByPin(users, pin, branchId, loggedInUser) {
    const cleaned = pin.replace(/\D/g, '');
    if (cleaned.length < 4) return null;

    if (loggedInUser) {
      const liveLoggedIn = users.find(
        (u) => u.id === loggedInUser.id && u.isActive
      );
      if (liveLoggedIn && liveLoggedIn.pin === cleaned) {
        return liveLoggedIn;
      }
      const adminMatch = users.find(
        (u) => u.isActive && u.role === 'admin' && u.pin === cleaned
      );
      return adminMatch ?? null;
    }

    const branchMatch = users.find(
      (u) =>
        u.isActive &&
        u.pin === cleaned &&
        (u.branchId === null || !branchId || u.branchId === branchId)
    );
    return branchMatch ?? null;
  },

  async createUser(input, currentUsers) {
    const cleanFullName = input.fullName.trim();
    const cleanUsername = input.username.trim().toLowerCase();
    const cleanPin = input.pin.replace(/\D/g, '');
    const assignedBranch: BranchId | null =
      input.role === 'admin' ? null : input.branchId ?? 'C1';

    if (!cleanFullName || !cleanUsername) {
      return { ok: false, error: 'Nama lengkap dan username wajib diisi.' };
    }
    if (input.password.length < 4) {
      return { ok: false, error: 'Password minimal 4 karakter.' };
    }
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      return { ok: false, error: 'PIN kasir harus 4 sampai 6 digit angka.' };
    }
    if (
      currentUsers.some((u) => u.username.toLowerCase() === cleanUsername)
    ) {
      return { ok: false, error: 'Username sudah terdaftar.' };
    }
    if (currentUsers.some((u) => u.pin === cleanPin && u.isActive)) {
      return {
        ok: false,
        error: 'PIN sudah dipakai oleh pengguna aktif lain.',
      };
    }

    const created: UserAccount = {
      id: `usr-${Date.now()}`,
      storeId: input.storeId ?? DEMO_STORE_ID,
      name: cleanFullName.split(' ')[0] || cleanFullName,
      fullName: cleanFullName,
      username: cleanUsername,
      password: input.password,
      role: input.role,
      branchId: assignedBranch,
      pin: cleanPin,
      isActive: true,
      demoLabel:
        input.role === 'admin'
          ? 'Admin Pusat'
          : `Kasir ${assignedBranch ?? 'C1'}`,
    };
    return { ok: true, user: created };
  },

  async toggleUserActive(userId, currentUsers) {
    const target = currentUsers.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    if (target.role === 'admin' && target.isActive) {
      const otherActiveAdmin = currentUsers.some(
        (u) => u.id !== userId && u.role === 'admin' && u.isActive
      );
      if (!otherActiveAdmin) {
        return {
          ok: false,
          error: 'Minimal harus ada 1 akun Admin yang aktif.',
        };
      }
    }
    const nextUsers = currentUsers.map((u) =>
      u.id === userId ? { ...u, isActive: !u.isActive } : u
    );
    return { ok: true, users: nextUsers };
  },
};

const apiAuthService: IAuthService = {
  ...mockAuthService,

  async login(credentials) {
    const res = await apiRequest<{ user: UserAccount; token: string }>(
      API_ENDPOINTS.auth.login,
      { method: 'POST', body: credentials }
    );
    setAuthToken(res.token);
    return { ok: true, user: res.user, token: res.token };
  },

  async createUser(input) {
    const user = await apiRequest<UserAccount>(API_ENDPOINTS.auth.users, {
      method: 'POST',
      body: input,
    });
    return { ok: true, user };
  },

  async toggleUserActive(userId, currentUsers) {
    const updated = await apiRequest<UserAccount>(
      API_ENDPOINTS.auth.toggleUserActive(userId),
      { method: 'PATCH' }
    );
    return {
      ok: true,
      users: currentUsers.map((u) => (u.id === userId ? updated : u)),
    };
  },
};

export const authService: IAuthService =
  DATA_SOURCE_MODE === 'api' ? apiAuthService : mockAuthService;

import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Store,
  User,
} from 'lucide-react';
import { QuickFillAccountList } from '@/src/components/auth/QuickFillAccountList';
import { useSession } from '@/src/context/SessionContext';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { canAccountLoginOnBranchDevice } from '@/src/domain/rbac';
import type { UserAccount } from '@/src/types/auth';

export function AccountLoginPage() {
  const { deviceBinding, login, unbindDevice } = useSession();
  const { allUsers, getStoreProfileById, getStoreBranchInfo } = useSettings();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const pinInputRef = useRef<HTMLInputElement | null>(null);

  if (!deviceBinding) return null;

  const storeProfile = getStoreProfileById(deviceBinding.storeId);
  const boundBranch = getStoreBranchInfo(
    deviceBinding.storeId,
    deviceBinding.branchId
  );

  const isOwnerPersonalDevice = deviceBinding.deviceType === 'owner_personal';

  const eligibleAccounts = allUsers.filter((u) =>
    canAccountLoginOnBranchDevice(
      u,
      deviceBinding.storeId,
      deviceBinding.branchId,
      deviceBinding.deviceType
    )
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPin = pin.replace(/\D/g, '');

    if (!cleanUsername || !cleanPin) {
      const msg = 'Username dan PIN wajib diisi.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    const storeAccount = allUsers.find(
      (u) =>
        u.storeId === deviceBinding.storeId &&
        u.username.toLowerCase() === cleanUsername
    );

    if (!storeAccount) {
      const msg = 'Username tidak ditemukan di toko ini.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    if (!storeAccount.isActive) {
      const msg = 'Akun ini sedang dinonaktifkan oleh Owner.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    if (
      !canAccountLoginOnBranchDevice(
        storeAccount,
        deviceBinding.storeId,
        deviceBinding.branchId,
        deviceBinding.deviceType
      )
    ) {
      const msg = isOwnerPersonalDevice
        ? 'Perangkat ini terdaftar sebagai Perangkat Pribadi Owner. Hanya akun Owner yang dapat masuk.'
        : `Akun Kasir ini terdaftar untuk cabang lain, tidak dapat masuk di ${boundBranch.name}.`;
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    if (storeAccount.pin !== cleanPin) {
      const msg = 'PIN salah. Silakan periksa kembali.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    setErrorMessage('');
    showToast('success', `Selamat datang, ${storeAccount.fullName}.`);
    login(storeAccount);
  };

  const handleQuickFillUsername = (account: UserAccount) => {
    setUsername(account.username);
    setPin('');
    setErrorMessage('');
    window.setTimeout(() => {
      pinInputRef.current?.focus();
    }, 30);
  };

  const handleUnbindDevice = () => {
    openConfirmDialog({
      title: 'Lepas Perangkat Ini?',
      message: `Perangkat "${deviceBinding.deviceName}" akan dilepas dari ${boundBranch.name} dan kembali ke halaman Welcome PurnaKas.`,
      confirmLabel: 'Ya, Lepas Perangkat',
      cancelLabel: 'Batal',
      tone: 'danger',
      onConfirm: () => {
        unbindDevice();
        showToast('info', 'Perangkat dilepas dari toko.');
      },
    });
  };

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Login Akun Cabang"
        className="w-full max-w-[440px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center overflow-hidden border border-[#DFE5DC] mb-3 shadow-sm">
            {storeProfile?.logoUrl ? (
              <img
                src={storeProfile.logoUrl}
                alt={storeProfile.storeName}
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-7 h-7" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#1C342C]">
            {storeProfile?.storeName ?? 'Toko PurnaKas'}
          </h1>
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-1.5">
            {isOwnerPersonalDevice ? (
              <span className="px-2.5 py-1 rounded-full bg-[#1C342C] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#A9CD9E]" />
                <span>Perangkat Pribadi Owner</span>
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#506F57]" />
                <span>{boundBranch.name}</span>
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-[#6F866C]">
            Perangkat: {deviceBinding.deviceName}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="account-login-username"
              className="block text-sm font-medium text-[#435B4D] mb-1.5"
            >
              Username Akun
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="account-login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan username"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="account-login-pin"
              className="block text-sm font-medium text-[#435B4D] mb-1.5"
            >
              PIN (4–6 Digit)
            </label>
            <div className="relative">
              <KeyRound
                className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={pinInputRef}
                id="account-login-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan PIN Anda"
                className="w-full min-h-[44px] pl-10 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.2em] text-sm font-bold placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-[#526B65] hover:text-[#1C342C] cursor-pointer"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[46px] bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm rounded-xl shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] transition-colors cursor-pointer"
          >
            Masuk
          </button>
        </form>

        <QuickFillAccountList
          accounts={eligibleAccounts}
          selectedUsername={username}
          onSelectAccount={handleQuickFillUsername}
        />

        <div className="mt-5 pt-4 border-t border-[#E8ECE5] text-center">
          <button
            type="button"
            onClick={handleUnbindDevice}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526B65] hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lepas Perangkat Ini</span>
          </button>
        </div>
      </section>
    </main>
  );
}

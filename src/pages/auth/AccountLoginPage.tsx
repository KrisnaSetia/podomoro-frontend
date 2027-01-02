import { useEffect, useRef, useState, type FormEvent } from "react";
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
} from "lucide-react";
import {
  QuickFillAccountList,
  type QuickFillAccountItem,
} from "@/src/components/auth/QuickFillAccountList";
import { SkeletonBlock } from "@/src/components/LoadingState";
import { useSession } from "@/src/context/SessionContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { ApiClientError } from "@/src/services/apiClient";
import {
  accountLoginApi,
  getDeviceAccountsApi,
  mapApiStoreToStoreProfile,
  revokeCurrentDeviceApi,
} from "@/src/services/authService";
import type { BranchInfo } from "@/src/types/auth";
import type { StoreProfile } from "@/src/types/pos";

export function AccountLoginPage() {
  const { deviceBinding, login, unbindDevice } = useSession();
  const { showToast, openConfirmDialog } = useUiFeedback();

  const [storeProfile, setStoreProfile] = useState<StoreProfile | null>(null);
  const [boundBranch, setBoundBranch] = useState<BranchInfo | null>(null);
  const [deviceDisplayName, setDeviceDisplayName] = useState<string>(
    deviceBinding?.deviceName ?? "",
  );
  const [isLogoLoaded, setIsLogoLoaded] = useState(false);
  const [isLogoError, setIsLogoError] = useState(false);
  const [eligibleAccounts, setEligibleAccounts] = useState<
    QuickFillAccountItem[]
  >([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);

  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const pinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!deviceBinding) return;
    let active = true;
    setIsLoadingAccounts(true);
    setIsLogoLoaded(false);
    setIsLogoError(false);

    void getDeviceAccountsApi()
      .then((res) => {
        if (!active) return;
        setStoreProfile(mapApiStoreToStoreProfile(res.store));
        setBoundBranch(res.branch);
        setDeviceDisplayName(res.device.name || deviceBinding.deviceName);
        setEligibleAccounts(res.accounts);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar akun perangkat.";
        setErrorMessage(msg);
      })
      .finally(() => {
        if (active) setIsLoadingAccounts(false);
      });

    return () => {
      active = false;
    };
  }, [deviceBinding]);

  if (!deviceBinding) return null;

  const isOwnerPersonalDevice = deviceBinding.deviceType === "owner_personal";
  const branchDisplayName = boundBranch?.name ?? "Cabang Terikat";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanUsername = username.trim().toLowerCase();
    const cleanPin = pin.replace(/\D/g, "");

    if (!cleanUsername || !cleanPin) {
      const msg = "Username dan PIN wajib diisi.";
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    if (cleanPin.length < 4 || cleanPin.length > 6) {
      const msg = "PIN harus 4 sampai 6 digit angka.";
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const res = await accountLoginApi({
        username: cleanUsername,
        pin: cleanPin,
      });
      showToast("success", `Selamat datang, ${res.user.fullName}.`);
      login(res.user);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Login gagal. Periksa kembali username dan PIN Anda.";
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFillUsername = (account: QuickFillAccountItem) => {
    setUsername(account.username);
    setPin("");
    setErrorMessage("");
    window.setTimeout(() => {
      pinInputRef.current?.focus();
    }, 30);
  };

  const handleUnbindDevice = () => {
    openConfirmDialog({
      title: "Lepas Perangkat Ini?",
      message: `Perangkat "${deviceBinding.deviceName}" akan dilepas dari ${branchDisplayName} dan kembali ke halaman Welcome PurnaKas.`,
      confirmLabel: "Ya, Lepas Perangkat",
      cancelLabel: "Batal",
      tone: "danger",
      onConfirm: () => {
        void revokeCurrentDeviceApi()
          .then(() => {
            unbindDevice();
            showToast("info", "Perangkat dilepas dari toko.");
          })
          .catch((err: unknown) => {
            if (err instanceof ApiClientError && err.status === 401) {
              unbindDevice();
              showToast("info", "Perangkat dilepas dari toko.");
              return;
            }
            showToast(
              "error",
              err instanceof Error
                ? err.message
                : "Gagal memutus perangkat dari server.",
            );
          });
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
          {isLoadingAccounts ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center w-full"
            >
              <span className="sr-only">Memuat informasi toko dan perangkat...</span>
              <SkeletonBlock className="w-14 h-14 rounded-2xl mb-3" />
              <SkeletonBlock className="h-6 w-44 rounded-lg" />
              <SkeletonBlock className="mt-2.5 h-6 w-36 rounded-full" />
              <SkeletonBlock className="mt-2 h-3.5 w-32 rounded-md" />
            </div>
          ) : (
            <>
              <div className="relative w-14 h-14 rounded-2xl bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center overflow-hidden border border-[#DFE5DC] mb-3 shadow-sm">
                {storeProfile?.logoUrl && !isLogoError ? (
                  <>
                    {!isLogoLoaded && (
                      <SkeletonBlock className="absolute inset-0 rounded-none" />
                    )}
                    <img
                      src={storeProfile.logoUrl}
                      alt={storeProfile.storeName}
                      onLoad={() => setIsLogoLoaded(true)}
                      onError={() => setIsLogoError(true)}
                      className={`w-full h-full object-cover transition-opacity duration-150 ${
                        isLogoLoaded ? "opacity-100" : "opacity-0"
                      }`}
                    />
                  </>
                ) : (
                  <Store className="w-7 h-7" aria-hidden="true" />
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#1C342C]">
                {storeProfile?.storeName ?? "Toko PurnaKas"}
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
                    <span>{branchDisplayName}</span>
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#6F866C]">
                Perangkat: {deviceDisplayName || deviceBinding.deviceName}
              </p>
            </>
          )}
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="account-login-username"
              className="block text-sm font-medium text-[#435B4D] mb-1.5"
            >
              Username Akun <span className="text-red-500" aria-hidden="true">*</span>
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
                  if (errorMessage) setErrorMessage("");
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
              PIN Akun <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <KeyRound
                className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={pinInputRef}
                id="account-login-pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder="Masukkan PIN"
                className="w-full min-h-[44px] pl-10 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.2em] text-sm font-bold placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? "Sembunyikan PIN" : "Lihat PIN"}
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
            disabled={isSubmitting}
            className="w-full min-h-[46px] bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm rounded-xl shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? "Memeriksa..." : "Masuk"}
          </button>
        </form>

        {isLoadingAccounts ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 pt-5 border-t border-[#E8ECE5]"
          >
            <span className="sr-only">Memuat daftar akun perangkat...</span>
            <SkeletonBlock className="h-3.5 w-44 mb-2.5" />
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="min-h-[48px] px-3 py-2 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] flex items-center justify-between gap-2"
                >
                  <SkeletonBlock className="h-3.5 w-16" />
                  <SkeletonBlock className="h-4 w-11 rounded-full shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <QuickFillAccountList
            accounts={eligibleAccounts}
            selectedUsername={username}
            onSelectAccount={handleQuickFillUsername}
          />
        )}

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

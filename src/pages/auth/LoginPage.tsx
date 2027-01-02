import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { GoogleAuthButton } from "@/src/components/auth/GoogleAuthButton";
import { MfaSetupPanel } from "@/src/components/auth/MfaSetupPanel";
import { PurnaKasLogo } from "@/src/components/auth/PurnaKasLogo";
import { useSession } from "@/src/context/SessionContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { PLATFORM_INFO } from "@/src/data/uiConstants";
import { OWNER_PERSONAL_DEVICE_LIMIT } from "@/src/domain/rbac";
import { ApiClientError } from "@/src/services/apiClient";
import {
  activateDeviceApi,
  bindOwnerDeviceApi,
  getOwnerContextApi,
} from "@/src/services/authService";
import { supabase } from "@/src/services/supabaseClient";
import type { BranchId, BranchInfo, DeviceType } from "@/src/types/auth";
import {
  extractAuthErrorMessage,
  isStaleSessionError,
} from "@/src/utils/authErrors";

type LoginTab = "owner" | "activation";
type OwnerPhase =
  | "checking"
  | "credentials"
  | "mfa_verify"
  | "mfa_setup"
  | "pick_branch";

interface ResolvedOwnerContext {
  storeId: string;
  storeName: string;
  ownerName: string;
  branches: BranchInfo[];
  ownerPersonalDevicesActive: number;
  ownerPersonalDevicesLimit: number;
}

export function LoginPage() {
  const navigate = useNavigate();

  const { bindDevice } = useSession();
  const { showToast } = useUiFeedback();

  const [tab, setTab] = useState<LoginTab>("owner");
  const [phase, setPhase] = useState<OwnerPhase>("checking");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Supabase User & MFA
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string>("");

  // Tab Owner
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [deviceNameInput, setDeviceNameInput] = useState("");
  const [ownerContext, setOwnerContext] = useState<ResolvedOwnerContext | null>(
    null,
  );
  const [bindingMode, setBindingMode] = useState<DeviceType>("branch_pos");
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>("");

  // Tab Kode Aktivasi
  const [activationCode, setActivationCode] = useState("");
  const [activationDeviceName, setActivationDeviceName] = useState("");

  const resolveOwnerStoreAndProceed = async (_user: User) => {
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const ctx = await getOwnerContextApi();
      const activeBranches = ctx.branches.filter((b) => b.isActive !== false);
      const mainBranch =
        activeBranches.find((b) => b.isMainBranch) ?? activeBranches[0];

      setOwnerContext({
        storeId: ctx.store.storeId ?? ctx.store.id ?? "",
        storeName: ctx.store.name,
        ownerName: ctx.owner.fullName,
        branches: activeBranches,
        ownerPersonalDevicesActive: ctx.ownerPersonalDevicesActive,
        ownerPersonalDevicesLimit:
          ctx.ownerPersonalDevicesLimit || OWNER_PERSONAL_DEVICE_LIMIT,
      });
      setSelectedBranchId(mainBranch?.id ?? "");
      setBindingMode("branch_pos");
      setPhase("pick_branch");
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.status === 404 || err.code === "NOT_FOUND") {
          showToast(
            "info",
            "Akun Owner ini belum memiliki toko. Silakan lengkapi pendaftaran toko terlebih dahulu.",
          );
          navigate("/register?sso=1", { replace: true });
          return;
        }
        if (err.status === 401 && err.code === "MFA_REQUIRED") {
          setPhase("mfa_setup");
          return;
        }
      }
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal mengambil data toko Owner dari server.";
      setErrorMessage(msg);
      showToast("error", msg);
      setPhase((prev) => (prev === "checking" ? "credentials" : prev));
    } finally {
      setIsSubmitting(false);
    }
  };

  const evaluateMfaAndProceed = async (user: User) => {
    setAuthUser(user);
    setPhase("checking");
    const [
      { data: aalData, error: aalError },
      { data: factorsData, error: factorsError },
    ] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);

    const mfaErr = aalError ?? factorsError;
    if (mfaErr) {
      if (isStaleSessionError(mfaErr)) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        setAuthUser(null);
        setPhase("credentials");
        return;
      }
      const msg = extractAuthErrorMessage(mfaErr);
      setErrorMessage(msg);
      showToast("error", msg);
      setPhase("credentials");
      return;
    }

    if (aalData?.currentLevel === "aal2") {
      await resolveOwnerStoreAndProceed(user);
      return;
    }

    const verifiedTotp = factorsData?.totp?.find(
      (f) => f.status === "verified",
    );
    if (verifiedTotp) {
      setMfaFactorId(verifiedTotp.id);
      setPhase("mfa_verify");
      return;
    }

    setPhase("mfa_setup");
  };

  // Cek sesi aktif saat halaman dibuka (Google OAuth, redirect, atau refresh di layar MFA)
  useEffect(() => {
    let cancelled = false;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        if (data.session?.user) {
          void evaluateMfaAndProceed(data.session.user);
        } else {
          setPhase("credentials");
        }
      })
      .catch(() => {
        if (!cancelled) setPhase("credentials");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleLogin = async () => {
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await supabase.auth.signOut().catch(() => {});
      window.sessionStorage.setItem("purnakas_oauth_intent", "login");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/sso-callback`,
        },
      });
      if (error) {
        const msg = extractAuthErrorMessage(
          error,
          "Gagal memulai login dengan Google.",
        );
        setErrorMessage(msg);
        showToast("error", msg);
      }
    } catch (err) {
      const msg = extractAuthErrorMessage(
        err,
        "Gagal memulai login dengan Google.",
      );
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOwnerCredentialsSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      const msg = "Email dan password Owner wajib diisi.";
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await supabase.auth.signOut().catch(() => {});
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        const msg = extractAuthErrorMessage(error);
        setErrorMessage(msg);
        showToast("error", msg);
        return;
      }

      await evaluateMfaAndProceed(data.user);
    } catch (err) {
      const msg = extractAuthErrorMessage(err);
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyMfaSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = otpCode.replace(/\D/g, "").slice(0, 6);
    if (!mfaFactorId || clean.length !== 6) {
      setErrorMessage("Masukkan 6 digit kode OTP Authenticator.");
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: clean,
      });
      if (error) {
        const msg = extractAuthErrorMessage(error);
        setErrorMessage(msg);
        showToast("error", msg);
        return;
      }

      const { data } = await supabase.auth.getUser();
      const verifiedUser = data.user ?? authUser;
      if (verifiedUser) {
        await resolveOwnerStoreAndProceed(verifiedUser);
      }
    } catch (err) {
      const msg = extractAuthErrorMessage(err);
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmBranchBinding = async () => {
    if (!ownerContext) return;

    const mainBranch =
      ownerContext.branches.find((b) => b.isMainBranch) ??
      ownerContext.branches[0];

    const targetBranch =
      bindingMode === "owner_personal"
        ? mainBranch
        : ownerContext.branches.find((b) => b.id === selectedBranchId);

    if (!targetBranch) {
      setErrorMessage("Pilih cabang tujuan terlebih dahulu.");
      return;
    }

    const defaultName =
      bindingMode === "owner_personal"
        ? "Perangkat Pribadi Owner"
        : `Perangkat ${targetBranch.name}`;

    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const res = await bindOwnerDeviceApi({
        branchId: targetBranch.id,
        deviceType: bindingMode,
        deviceName: deviceNameInput.trim() || defaultName,
      });

      bindDevice({
        deviceId: res.device.id,
        storeId: ownerContext.storeId,
        branchId: res.device.branchId,
        deviceType: res.device.deviceType,
        deviceName: res.device.name,
        boundAt: res.device.boundAt,
      });

      showToast(
        "success",
        res.device.deviceType === "owner_personal"
          ? "Perangkat diikat sebagai Perangkat Pribadi Owner. Silakan masuk dengan PIN Owner."
          : `Perangkat terhubung ke ${targetBranch.name}. Silakan masuk dengan akun cabang.`,
      );
      navigate("/account-login", { replace: true });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal mengikat perangkat ke server.";
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRedeemActivation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = activationCode.trim().toUpperCase();
    if (!cleanCode) {
      const msg = "Masukkan kode aktivasi perangkat terlebih dahulu.";
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const res = await activateDeviceApi({
        code: cleanCode,
        deviceName: activationDeviceName.trim() || undefined,
      });

      bindDevice({
        deviceId: res.device.id,
        storeId: res.device.storeId,
        branchId: res.device.branchId,
        deviceType: "branch_pos",
        deviceName: res.device.name,
        boundAt: res.device.boundAt,
      });

      showToast(
        "success",
        `Perangkat "${res.device.name}" berhasil diaktifkan untuk ${res.branch.name}.`,
      );
      navigate("/account-login", { replace: true });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Kode aktivasi tidak valid.";
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Login"
        className={`w-full bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8 transition-[max-width] duration-150 ${
          tab === "owner" && phase === "mfa_setup"
            ? "max-w-[600px]"
            : "max-w-[460px]"
        }`}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <PurnaKasLogo className="w-12 h-12 mb-3" />
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            {PLATFORM_INFO.name}
          </h1>
          <p className="mt-1 text-xs text-[#526B65]">{PLATFORM_INFO.tagline}</p>
        </div>

        {/* Tab Switcher: Login Owner vs Kode Aktivasi Perangkat */}
        {phase === "credentials" && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F6F5F0] border border-[#DFE5DC] mb-6">
            <button
              type="button"
              onClick={() => {
                setTab("owner");
                setErrorMessage("");
              }}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "owner"
                  ? "bg-[#1C342C] text-[#FCFBF8] shadow-sm"
                  : "text-[#435B4D] hover:text-[#1C342C]"
              }`}
            >
              Login Owner
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("activation");
                setErrorMessage("");
              }}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === "activation"
                  ? "bg-[#1C342C] text-[#FCFBF8] shadow-sm"
                  : "text-[#435B4D] hover:text-[#1C342C]"
              }`}
            >
              Kode Aktivasi Perangkat
            </button>
          </div>
        )}

        {/* PHASE: MEMERIKSA SESI / STATUS MFA */}
        {tab === "owner" && phase === "checking" && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-6 flex flex-col items-center text-center gap-2.5"
          >
            <Loader2
              className="w-6 h-6 text-[#506F57] animate-spin"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[#1C342C]">
              Memeriksa sesi autentikasi...
            </p>
            <p className="text-xs text-[#526B65]">
              Mohon tunggu sebentar, sedang mengecek status MFA akun Anda.
            </p>
          </div>
        )}

        {/* TAB 1: LOGIN OWNER */}
        {tab === "owner" && phase === "credentials" && (
          <div className="space-y-4">
            <GoogleAuthButton
              label="Masuk dengan Google"
              disabled={isSubmitting}
              onClick={() => void handleGoogleLogin()}
            />

            <div className="flex items-center gap-3 text-[11px] font-semibold text-[#6F866C]">
              <span className="h-px flex-1 bg-[#DFE5DC]" />
              <span>atau masuk dengan Email</span>
              <span className="h-px flex-1 bg-[#DFE5DC]" />
            </div>

            <form
              onSubmit={(e) => void handleOwnerCredentialsSubmit(e)}
              className="space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="owner-login-email"
                  className="block text-sm font-medium text-[#435B4D] mb-1.5"
                >
                  Email{" "}
                  <span className="text-red-500" aria-hidden="true">
                    *
                  </span>
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="owner-login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Masukkan Email Owner"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="owner-login-password"
                    className="block text-sm font-medium text-[#435B4D]"
                  >
                    Password Owner{" "}
                    <span className="text-red-500" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#506F57] hover:text-[#1C342C] hover:underline"
                  >
                    Lupa Password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="owner-login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Masukkan password"
                    className="w-full min-h-[44px] pl-10 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Lihat password"
                    }
                    className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-[#526B65] hover:text-[#1C342C] cursor-pointer"
                  >
                    {showPassword ? (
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
                {isSubmitting ? "Memeriksa..." : "Lanjut Verifikasi MFA"}
              </button>
            </form>
          </div>
        )}

        {/* PHASE: VERIFIKASI MFA OTP */}
        {tab === "owner" && phase === "mfa_verify" && (
          <form
            onSubmit={(e) => void handleVerifyMfaSubmit(e)}
            className="space-y-4"
          >
            <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#506F57] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#1C342C]">
                  Verifikasi Dua Langkah (MFA)
                </p>
                <p className="text-[11px] text-[#435B4D] mt-0.5">
                  Masukkan 6 digit kode OTP dari aplikasi Authenticator Anda.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="login-mfa-otp"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Kode OTP Authenticator (6 Digit){" "}
                <span className="text-red-500" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-mfa-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (errorMessage) setErrorMessage("");
                  }}
                  placeholder="000000"
                  className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.25em] text-center text-base font-bold placeholder:tracking-normal placeholder:font-sans placeholder:font-normal"
                />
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

            <div className="flex gap-2.5">
              <button
                type="submit"
                disabled={isSubmitting || otpCode.length < 6}
                className="flex-1 min-h-[46px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Memverifikasi..." : "Verifikasi Kode"}
              </button>
            </div>
          </form>
        )}

        {/* PHASE: SETUP MFA JIKA BELUM AKTIF */}
        {tab === "owner" && phase === "mfa_setup" && authUser && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#1C342C] truncate">
                Akun Owner aktif: <strong>{authUser.email ?? email}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  void supabase.auth.signOut().catch(() => {});
                  setAuthUser(null);
                  setPhase("credentials");
                  setErrorMessage("");
                }}
                className="font-bold text-[#435B4D] hover:text-red-700 shrink-0 cursor-pointer"
              >
                Ganti Akun
              </button>
            </div>

            <MfaSetupPanel
              title="Wajib Aktifkan MFA Terlebih Dahulu"
              subtitle="Akun Owner Anda belum mengaktifkan Authenticator. Pindai QR Code berikut sebelum mengikat perangkat."
              onVerified={() => resolveOwnerStoreAndProceed(authUser)}
            />
          </div>
        )}

        {/* PHASE: PILIH TIPE PERANGKAT & CABANG UNTUK PENGIKATAN */}
        {tab === "owner" &&
          phase === "pick_branch" &&
          ownerContext &&
          (() => {
            const ownerPersonalCount = ownerContext.ownerPersonalDevicesActive;
            const ownerPersonalLimit = ownerContext.ownerPersonalDevicesLimit;
            const isOwnerPersonalFull =
              ownerPersonalCount >= ownerPersonalLimit;
            const activeBranches = ownerContext.branches;
            const mainBranch =
              activeBranches.find((b) => b.isMainBranch) ?? activeBranches[0];

            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] p-3.5 flex items-start gap-2.5">
                  <Building2 className="w-5 h-5 text-[#506F57] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#1C342C]">
                      Ikat Perangkat ({ownerContext.storeName})
                    </p>
                    <p className="text-[11px] text-[#435B4D] mt-0.5">
                      Pilih tipe pengikatan perangkat untuk login dengan PIN
                    </p>
                  </div>
                </div>

                {/* Pilihan Tipe Perangkat */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#435B4D]">
                    Tipe Perangkat
                  </p>

                  <button
                    type="button"
                    disabled={isOwnerPersonalFull}
                    onClick={() => {
                      if (isOwnerPersonalFull) return;
                      setBindingMode("owner_personal");
                      setErrorMessage("");
                    }}
                    className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                      isOwnerPersonalFull
                        ? "bg-[#EFEFE8] border-[#DFE5DC] opacity-60 cursor-not-allowed"
                        : bindingMode === "owner_personal"
                          ? "bg-[#EAF3E7] border-[#506F57] cursor-pointer"
                          : "bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60 cursor-pointer"
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isOwnerPersonalFull
                          ? "bg-[#94A39B] text-[#FCFBF8]"
                          : "bg-[#1C342C] text-[#FCFBF8]"
                      }`}
                    >
                      <Crown className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-sm font-bold text-[#1C342C]">
                          Perangkat Pribadi Owner
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isOwnerPersonalFull
                              ? "bg-[#DFE5DC] text-[#526B65]"
                              : "bg-[#FCFBF8] border border-[#A9CD9E] text-[#1C342C]"
                          }`}
                        >
                          {isOwnerPersonalFull
                            ? `Penuh (${ownerPersonalCount}/${ownerPersonalLimit})`
                            : `${ownerPersonalCount}/${ownerPersonalLimit} terpakai`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#526B65] mt-0.5">
                        {isOwnerPersonalFull
                          ? "Kuota perangkat pribadi Owner sudah penuh. Putus perangkat lama di Manajemen Perangkat terlebih dahulu."
                          : "Khusus akun Owner. Bebas pantau semua manajemen cabang & buka POS."}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setBindingMode("branch_pos");
                      setErrorMessage("");
                    }}
                    className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      bindingMode === "branch_pos"
                        ? "bg-[#EAF3E7] border-[#506F57]"
                        : "bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60"
                    }`}
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#506F57] text-[#FCFBF8] flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C342C]">
                        Perangkat Cabang (Operasional / Kasir)
                      </p>
                      <p className="text-[11px] text-[#526B65] mt-0.5">
                        Diikat ke 1 cabang untuk dipakai bersama oleh Owner,
                        Admin, dan Kasir cabang tersebut.
                      </p>
                    </div>
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="device-name-input"
                    className="block text-xs font-semibold text-[#435B4D] mb-1.5"
                  >
                    Nama Perangkat (Opsional)
                  </label>
                  <input
                    id="device-name-input"
                    type="text"
                    value={deviceNameInput}
                    onChange={(e) => setDeviceNameInput(e.target.value)}
                    placeholder={
                      bindingMode === "owner_personal"
                        ? "Contoh: HP Pribadi Owner / Laptop Owner"
                        : "Contoh: PC Kasir Depan"
                    }
                    className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-sm text-[#1C342C]"
                  />
                </div>

                {bindingMode === "branch_pos" ? (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-0.5">
                    <p className="text-xs font-semibold text-[#435B4D]">
                      Pilih Cabang Perangkat
                    </p>
                    {activeBranches.map((branch) => {
                      const isSelected = selectedBranchId === branch.id;
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => setSelectedBranchId(branch.id)}
                          className={`w-full p-3 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#EAF3E7] border-[#506F57]"
                              : "bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60"
                          }`}
                        >
                          <span className="w-9 h-9 rounded-lg bg-[#1C342C] text-[#FCFBF8] text-xs font-extrabold flex items-center justify-center shrink-0">
                            {branch.shortCode}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#1C342C] truncate">
                              {branch.name}
                            </p>
                            <p className="text-[11px] text-[#526B65] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 shrink-0 text-[#506F57]" />
                              <span className="truncate">{branch.address}</span>
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] px-3.5 py-2.5 text-[11px] text-[#526B65]">
                    Cabang Default:{" "}
                    <strong className="text-[#1C342C]">
                      {mainBranch?.name ?? "Cabang Utama"}
                    </strong>
                    . Anda tetap bebas berpindah ke semua cabang di POS &amp;
                    Manajemen Toko.
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-xs text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    isSubmitting ||
                    (bindingMode === "owner_personal"
                      ? isOwnerPersonalFull
                      : !selectedBranchId)
                  }
                  onClick={() => void handleConfirmBranchBinding()}
                  className="w-full min-h-[46px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting
                    ? "Mengikat Perangkat..."
                    : bindingMode === "owner_personal"
                      ? "Ikat sebagai Perangkat Owner & Lanjutkan"
                      : "Ikat Perangkat Cabang & Lanjutkan"}
                </button>
              </div>
            );
          })()}

        {/* TAB 2: KODE AKTIVASI PERANGKAT */}
        {tab === "activation" && (
          <form
            onSubmit={(e) => void handleRedeemActivation(e)}
            className="space-y-4"
            noValidate
          >
            <div className="rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] p-3.5 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E]/70 text-[#506F57] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1C342C]">
                  Aktivasi Tanpa Login Owner
                </p>
                <p className="text-[11px] text-[#526B65] mt-0.5 leading-relaxed">
                  Masukkan kode aktivasi sekali pakai yang
                  dibuat telah dibuat oleh Owner (hanya berlaku 10 menit)
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="activation-code-input"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Kode Aktivasi{" "}
                <span className="text-red-500" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="activation-code-input"
                  type="text"
                  autoComplete="off"
                  value={activationCode}
                  onChange={(e) => {
                    setActivationCode(e.target.value.toUpperCase());
                    if (errorMessage) setErrorMessage("");
                  }}
                  placeholder="Contoh: PK-A7K9M2"
                  className="w-full min-h-[46px] pl-10 pr-10 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.2em] text-center text-base font-bold uppercase placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-sm placeholder:text-[#6F866C]/70 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="activation-device-name"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Nama Perangkat (Opsional)
              </label>
              <div className="relative">
                <Smartphone
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="activation-device-name"
                  type="text"
                  value={activationDeviceName}
                  onChange={(e) => setActivationDeviceName(e.target.value)}
                  placeholder="Contoh: Tablet Kasir Cabang 2"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm placeholder:text-[#6F866C]/70 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] transition-colors"
                />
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
              className="w-full min-h-[46px] mt-1 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] disabled:opacity-50 cursor-pointer transition-colors"
            >
              {isSubmitting ? "Mengaktifkan..." : "Aktifkan Perangkat"}
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-[#E8ECE5] flex items-center justify-between text-xs">
          <Link
            to="/welcome"
            className="inline-flex items-center gap-1 font-semibold text-[#526B65] hover:text-[#1C342C]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Halaman Awal</span>
          </Link>
          <Link
            to="/register"
            className="font-bold text-[#1C342C] hover:text-[#506F57] hover:underline"
          >
            Register Toko Baru
          </Link>
        </div>
      </section>
    </main>
  );
}

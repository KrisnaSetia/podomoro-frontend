import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Store,
  Trash2,
} from "lucide-react";
import { GoogleAuthButton } from "@/src/components/auth/GoogleAuthButton";
import { MfaSetupPanel } from "@/src/components/auth/MfaSetupPanel";
import { PurnaKasLogo } from "@/src/components/auth/PurnaKasLogo";
import { useSession } from "@/src/context/SessionContext";
import { useSettings } from "@/src/context/SettingsContext";
import { useUiFeedback } from "@/src/context/UiFeedbackContext";
import { PLATFORM_INFO } from "@/src/data/accounts";
import { OWNER_PERSONAL_DEVICE_LIMIT } from "@/src/domain/rbac";
import { supabase } from "@/src/services/supabaseClient";
import type { DeviceType } from "@/src/types/auth";
import { extractAuthErrorMessage } from "@/src/utils/authErrors";

const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_LOGO_SIZE_BYTES = 200 * 1024; // 200 KB

interface BranchDraft {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
}

const STEP_LABELS = [
  { num: 1, title: "Akun & MFA" },
  { num: 2, title: "Pemilik & Toko" },
  { num: 3, title: "Daftar Cabang" },
] as const;

export function RegisterStorePage() {
  const [searchParams] = useSearchParams();
  const {
    allUsers,
    isStoreNameRegistered,
    registerNewStore,
    registerBoundDevice,
  } = useSettings();
  const { bindDevice, login, setActivePosBranchId } = useSession();
  const { showToast } = useUiFeedback();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Supabase Auth state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isMfaDone, setIsMfaDone] = useState(false);

  // Step 1: Akun Owner
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Pemilik & Toko
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [storeName, setStoreName] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | undefined>(undefined);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3: Daftar Cabang & Tipe Perangkat
  const [branchDrafts, setBranchDrafts] = useState<BranchDraft[]>([
    {
      id: "draft-1",
      name: "Pusat",
      code: "C1",
      address: "",
      phone: "",
    },
  ]);
  const [registerDeviceType, setRegisterDeviceType] =
    useState<DeviceType>("owner_personal");

  const isFromSso = searchParams.get("sso") === "1";

  const allUsersRef = useRef(allUsers);
  allUsersRef.current = allUsers;

  const isAlreadyRegisteredOwner = (
    authId?: string | null,
    candidateEmail?: string | null,
  ): boolean => {
    const normalizedEmail = candidateEmail?.trim().toLowerCase();
    return allUsersRef.current.some(
      (u) =>
        (authId && u.authUserId === authId) ||
        (normalizedEmail && u.email?.toLowerCase() === normalizedEmail),
    );
  };

  const syncUserAndMfaStatus = async (user: User | null) => {
    if (!user) {
      setAuthUser(null);
      setIsMfaDone(false);
      return;
    }

    const primaryEmail = user.email?.trim().toLowerCase() ?? "";
    if (isAlreadyRegisteredOwner(user.id, primaryEmail)) {
      await supabase.auth.signOut().catch(() => {});
      setAuthUser(null);
      setIsMfaDone(false);
      setStep(1);
      const msg = `Email "${primaryEmail || "Google ini"}" sudah terdaftar untuk sebuah toko. Silakan masuk melalui halaman Login.`;
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    setAuthUser(user);

    if (primaryEmail) {
      setEmail((prev) => prev || primaryEmail);
      setOwnerEmail((prev) => prev || primaryEmail);
    }
    const meta = user.user_metadata ?? {};
    const fullName =
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      "";
    if (fullName) {
      setOwnerName((prev) => prev || fullName);
    }

    const { data: factors } = await supabase.auth.mfa.listFactors();
    const hasVerified = Boolean(
      factors?.totp?.some((f) => f.status === "verified"),
    );
    setIsMfaDone(hasVerified);
  };

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      void syncUserAndMfaStatus(data.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncUserAndMfaStatus(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleGoogleSignUp = async () => {
    setErrorMessage("");
    setIsSubmittingAuth(true);
    try {
      if (authUser) {
        await supabase.auth.signOut();
      }
      window.sessionStorage.setItem("purnakas_oauth_intent", "register");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/sso-callback`,
        },
      });
      if (error) {
        const msg = extractAuthErrorMessage(
          error,
          "Gagal memulai pendaftaran dengan Google.",
        );
        setErrorMessage(msg);
        showToast("error", msg);
      }
    } catch (err) {
      const msg = extractAuthErrorMessage(
        err,
        "Gagal memulai pendaftaran dengan Google.",
      );
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleCreateSupabaseAccount = async () => {
    const cleanUsername = username.trim().toLowerCase();
    const cleanPin = pin.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanUsername || cleanUsername.length < 3) {
      setErrorMessage("Username Owner wajib diisi minimal 3 karakter.");
      return;
    }
    if (/\s/.test(cleanUsername)) {
      setErrorMessage("Username tidak boleh mengandung spasi.");
      return;
    }
    if (allUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
      setErrorMessage(
        `Username "${cleanUsername}" sudah digunakan. Pilih username lain.`,
      );
      return;
    }
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      setErrorMessage("PIN Owner wajib diisi 4 sampai 6 digit angka.");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Email Owner wajib diisi dengan format yang valid.");
      return;
    }
    if (allUsers.some((u) => u.email?.toLowerCase() === cleanEmail)) {
      setErrorMessage(`Email "${cleanEmail}" sudah terdaftar di sistem.`);
      return;
    }
    if (password.trim().length < 8) {
      setErrorMessage("Password Owner minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Konfirmasi password tidak cocok.");
      return;
    }

    setErrorMessage("");
    setIsSubmittingAuth(true);
    try {
      if (authUser) {
        await supabase.auth.signOut();
      }
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            purnakas_username: cleanUsername,
            role: "owner",
          },
        },
      });
      if (error) {
        const msg = extractAuthErrorMessage(error);
        setErrorMessage(msg);
        showToast("error", msg);
        return;
      }

      if (!data.session) {
        const msg =
          "Confirm email masih aktif di Supabase Dashboard. Matikan opsi Confirm email di Authentication → Providers → Email agar langsung ke QR MFA.";
        setErrorMessage(msg);
        showToast("warning", msg);
        return;
      }

      setOwnerEmail(cleanEmail);
      await syncUserAndMfaStatus(data.user);
      showToast(
        "success",
        "Akun dibuat! Sekarang pindai QR Code MFA dengan Authenticator.",
      );
    } catch (err) {
      const msg = extractAuthErrorMessage(err);
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleNextFromStep1 = () => {
    if (!authUser) {
      setErrorMessage(
        "Buat akun Owner terlebih dahulu sebelum melanjutkan ke verifikasi MFA.",
      );
      return;
    }
    if (isAlreadyRegisteredOwner(authUser.id, authUser.email)) {
      const msg = `Email "${authUser.email ?? ""}" sudah terdaftar untuk sebuah toko. Silakan masuk melalui halaman Login.`;
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }
    if (!isMfaDone) {
      setErrorMessage(
        "Selesaikan verifikasi QR Code MFA (6 digit OTP Authenticator) sebelum melanjutkan.",
      );
      return;
    }
    setErrorMessage("");
    setStep(2);
  };

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
      showToast(
        "error",
        "Format file tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.",
      );
      return;
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      showToast(
        "error",
        "Ukuran logo melebihi 200 KB. Kompres atau pilih file yang lebih kecil.",
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleNextFromStep2 = () => {
    const cleanUsername = username.trim().toLowerCase();
    const cleanPin = pin.replace(/\D/g, "");

    if (
      !cleanUsername ||
      cleanUsername.length < 3 ||
      /\s/.test(cleanUsername)
    ) {
      setErrorMessage("Username Owner minimal 3 karakter dan tanpa spasi.");
      return;
    }
    if (allUsers.some((u) => u.username.toLowerCase() === cleanUsername)) {
      setErrorMessage(`Username "${cleanUsername}" sudah digunakan.`);
      return;
    }
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      setErrorMessage("PIN Owner wajib diisi 4 sampai 6 digit angka.");
      return;
    }
    if (!ownerName.trim()) {
      setErrorMessage("Nama pemilik toko wajib diisi.");
      return;
    }
    if (!ownerEmail.trim() || !ownerEmail.includes("@")) {
      setErrorMessage("Email pemilik wajib diisi dengan format valid.");
      return;
    }
    if (!storeName.trim()) {
      setErrorMessage("Nama toko wajib diisi.");
      return;
    }
    if (isStoreNameRegistered(storeName)) {
      setErrorMessage(
        `Toko "${storeName.trim()}" sudah terdaftar. Pendaftaran cukup dilakukan 1 kali per toko — silakan masuk melalui halaman Login.`,
      );
      return;
    }
    setErrorMessage("");
    setStep(3);
  };

  const handleAddBranchRow = () => {
    const nextNum = branchDrafts.length + 1;
    setBranchDrafts((prev) => [
      ...prev,
      {
        id: `draft-${Date.now()}-${nextNum}`,
        name: `Cabang ${nextNum}`,
        code: `C${nextNum}`,
        address: "",
        phone: "",
      },
    ]);
  };

  const handleUpdateBranchRow = (
    id: string,
    field: keyof Omit<BranchDraft, "id">,
    value: string,
  ) => {
    setBranchDrafts((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
    if (errorMessage) setErrorMessage("");
  };

  const handleRemoveBranchRow = (id: string) => {
    if (branchDrafts.length <= 1) return;
    setBranchDrafts((prev) => prev.filter((row) => row.id !== id));
  };

  const handleFinishRegistration = () => {
    const invalidBranch = branchDrafts.find(
      (b) => !b.name.trim() || !b.address.trim(),
    );
    if (invalidBranch) {
      setErrorMessage("Nama dan alamat setiap cabang wajib diisi.");
      return;
    }

    const result = registerNewStore({
      authUserId: authUser?.id,
      username,
      email: ownerEmail || email,
      pin,
      ownerName,
      ownerEmail,
      ownerPhone: ownerPhone.trim() || undefined,
      storeName,
      logoUrl,
      branches: branchDrafts.map((b, idx) => ({
        name: b.name.trim(),
        code: b.code.trim() || `C${idx + 1}`,
        address: b.address.trim(),
        phone: b.phone.trim() || undefined,
        isMainBranch: idx === 0,
      })),
    });

    if (!result.ok || !result.user || !result.mainBranchId) {
      const msg = result.error ?? "Gagal mendaftarkan toko baru.";
      setErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    const boundDevice = registerBoundDevice({
      storeId: result.user.storeId,
      branchId: result.mainBranchId,
      deviceType: registerDeviceType,
      deviceName:
        registerDeviceType === "owner_personal"
          ? "Perangkat Pribadi Owner"
          : `Perangkat Utama (${result.mainBranchId})`,
      boundByLabel: `Registrasi Owner (${result.user.fullName})`,
    });

    bindDevice({
      deviceId: boundDevice.id,
      storeId: result.user.storeId,
      branchId: result.mainBranchId,
      deviceType: registerDeviceType,
      deviceName: boundDevice.name,
      boundAt: boundDevice.boundAt,
    });
    login(result.user);
    setActivePosBranchId(result.mainBranchId);
    showToast(
      "success",
      `Toko "${storeName.trim()}" berhasil didaftarkan! Selamat datang, ${ownerName.trim()}.`,
    );
    navigate("/admin/dashboard", { replace: true });
  };

  const showUsernamePinInStep2 = isFromSso || !username.trim() || !pin.trim();

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Daftar Toko Baru"
        className="w-full max-w-[600px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <PurnaKasLogo className="w-12 h-12 mb-3" />
          <p className="text-xs font-bold uppercase tracking-wider text-[#506F57]">
            {PLATFORM_INFO.name}
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#1C342C]">
            Daftarkan Toko Baru
          </h1>
          <p className="mt-1 text-xs text-[#526B65]">
            1 toko memiliki 1 Owner dengan autentikasi MFA Authenticator.
          </p>
        </div>

        {/* 3-Step Progress Indicator */}
        <nav aria-label="Tahapan pendaftaran" className="mb-6">
          <ol className="grid grid-cols-3 gap-2">
            {STEP_LABELS.map((item) => {
              const isActive = step === item.num;
              const isDone = step > item.num;
              return (
                <li
                  key={item.num}
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-2 transition-colors ${
                    isActive
                      ? "bg-[#1C342C] text-[#FCFBF8] border-[#1C342C]"
                      : isDone
                        ? "bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]"
                        : "bg-[#F6F5F0] text-[#6F866C] border-[#DFE5DC]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      isActive
                        ? "bg-[#FCFBF8] text-[#1C342C]"
                        : isDone
                          ? "bg-[#506F57] text-[#FCFBF8]"
                          : "bg-[#DFE5DC] text-[#526B65]"
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : item.num}
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold truncate">
                    {item.title}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* STEP 1: Akun Owner + MFA QR Code */}
        {step === 1 && (
          <div className="space-y-4">
            {!authUser ? (
              <>
                <GoogleAuthButton
                  label="Daftar dengan Google"
                  disabled={isSubmittingAuth}
                  onClick={() => void handleGoogleSignUp()}
                />

                <div className="flex items-center gap-3 text-[11px] font-semibold text-[#6F866C]">
                  <span className="h-px flex-1 bg-[#DFE5DC]" />
                  <span>atau daftar dengan Email Owner</span>
                  <span className="h-px flex-1 bg-[#DFE5DC]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="reg-username"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      Username Owner
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMessage) setErrorMessage("");
                      }}
                      placeholder="Contoh: owner_berkah"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-pin"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      PIN Kasir / Owner (4–6 Digit)
                    </label>
                    <input
                      id="reg-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                        if (errorMessage) setErrorMessage("");
                      }}
                      placeholder="Contoh: 123456"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-widest text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-[#435B4D] mb-1.5"
                  >
                    Email Owner
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="nama@tokoanda.id"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      Password (Min. 8 Karakter)
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage("");
                        }}
                        placeholder="Minimal 8 karakter"
                        className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? "Sembunyikan password"
                            : "Lihat password"
                        }
                        className="absolute inset-y-0 right-0 w-10 flex items-center justify-center text-[#526B65] hover:text-[#1C342C] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-confirm-password"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="reg-confirm-password"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errorMessage) setErrorMessage("");
                      }}
                      placeholder="Ulangi password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmittingAuth}
                  onClick={() => void handleCreateSupabaseAccount()}
                  className="w-full min-h-[46px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-sm font-bold disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {isSubmittingAuth
                    ? "Membuat Akun Owner..."
                    : "Buat Akun & Generate QR MFA"}
                </button>
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#1C342C] truncate">
                    Akun Owner aktif: <strong>{authUser.email ?? email}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void supabase.auth.signOut()}
                    className="font-bold text-[#435B4D] hover:text-red-700 shrink-0 cursor-pointer"
                  >
                    Ganti Akun
                  </button>
                </div>

                <MfaSetupPanel
                  onVerified={() => {
                    setIsMfaDone(true);
                    setErrorMessage("");
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Detail Pemilik & Toko */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="w-full sm:w-[168px] shrink-0 rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-3.5 flex flex-col items-center text-center">
                <div className="w-20 h-20 rounded-xl bg-[#EFEFE8] border border-[#DFE5DC] flex items-center justify-center overflow-hidden mb-2.5">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Pratinjau logo toko"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Store className="w-8 h-8 text-[#6F866C]" />
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="min-h-[34px] px-3 rounded-lg border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{logoUrl ? "Ganti Logo" : "Pilih Logo"}</span>
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl(undefined)}
                      aria-label="Hapus logo"
                      className="w-8 h-8 rounded-lg border border-red-200 bg-red-50 text-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-snug text-[#6F866C]">
                  Format: JPG, PNG, WEBP • Maks. 200 KB
                </p>
              </div>

              <div className="flex-1 w-full space-y-3.5">
                {showUsernamePinInStep2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="reg-step2-username"
                        className="block text-sm font-medium text-[#435B4D] mb-1.5"
                      >
                        Username Owner
                      </label>
                      <input
                        id="reg-step2-username"
                        type="text"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (errorMessage) setErrorMessage("");
                        }}
                        placeholder="owner_toko"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-step2-pin"
                        className="block text-sm font-medium text-[#435B4D] mb-1.5"
                      >
                        PIN Owner (4–6 Digit)
                      </label>
                      <input
                        id="reg-step2-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pin}
                        onChange={(e) => {
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                          if (errorMessage) setErrorMessage("");
                        }}
                        placeholder="123456"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-widest text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-store-name"
                    className="block text-sm font-medium text-[#435B4D] mb-1.5"
                  >
                    Nama Toko
                  </label>
                  <input
                    id="reg-store-name"
                    type="text"
                    value={storeName}
                    onChange={(e) => {
                      setStoreName(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Contoh: Toko Sembako Berkah Jaya"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-owner-name"
                    className="block text-sm font-medium text-[#435B4D] mb-1.5"
                  >
                    Nama Pemilik
                  </label>
                  <input
                    id="reg-owner-name"
                    type="text"
                    value={ownerName}
                    onChange={(e) => {
                      setOwnerName(e.target.value);
                      if (errorMessage) setErrorMessage("");
                    }}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-owner-email"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      Email Pemilik
                    </label>
                    <input
                      id="reg-owner-email"
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => {
                        setOwnerEmail(e.target.value);
                        if (errorMessage) setErrorMessage("");
                      }}
                      placeholder="owner@toko.id"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-owner-phone"
                      className="block text-sm font-medium text-[#435B4D] mb-1.5"
                    >
                      No. HP / WA (Opsional)
                    </label>
                    <input
                      id="reg-owner-phone"
                      type="tel"
                      value={ownerPhone}
                      onChange={(e) => setOwnerPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Daftar Cabang Toko */}
        {step === 3 && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1C342C]">
                <Building2 className="w-4 h-4 text-[#506F57]" />
                <span>Daftar Cabang Toko ({branchDrafts.length})</span>
              </div>
              <button
                type="button"
                onClick={handleAddBranchRow}
                className="min-h-[36px] px-3 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Cabang</span>
              </button>
            </div>

            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-0.5">
              {branchDrafts.map((branch, idx) => (
                <div
                  key={branch.id}
                  className="rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1C342C] text-[#FCFBF8] text-[11px] font-bold">
                        {branch.code || `C${idx + 1}`}
                      </span>
                      {idx === 0 ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[11px] font-bold">
                          Pusat
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#526B65]">
                          Cabang Tambahan
                        </span>
                      )}
                    </div>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBranchRow(branch.id)}
                        aria-label={`Hapus cabang ${branch.name}`}
                        className="w-8 h-8 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#435B4D] mb-1">
                        Nama Cabang
                      </label>
                      <input
                        type="text"
                        value={branch.name}
                        onChange={(e) =>
                          handleUpdateBranchRow(
                            branch.id,
                            "name",
                            e.target.value,
                          )
                        }
                        placeholder="Contoh: Pusat A"
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#435B4D] mb-1">
                        Kode
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={branch.code}
                        onChange={(e) =>
                          handleUpdateBranchRow(
                            branch.id,
                            "code",
                            e.target.value.toUpperCase(),
                          )
                        }
                        placeholder={`C${idx + 1}`}
                        className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#435B4D] mb-1">
                      Alamat Cabang
                    </label>
                    <input
                      type="text"
                      value={branch.address}
                      onChange={(e) =>
                        handleUpdateBranchRow(
                          branch.id,
                          "address",
                          e.target.value,
                        )
                      }
                      placeholder="Contoh: Jl. Raya Merdeka No. 12, Bekasi"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Pilihan Tipe Pengikatan Perangkat Ini */}
            <div className="pt-2 border-t border-[#E8ECE5] space-y-2">
              <p className="text-xs font-bold text-[#1C342C]">
                Ikat Perangkat Ini Sebagai
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRegisterDeviceType("owner_personal")}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                    registerDeviceType === "owner_personal"
                      ? "bg-[#EAF3E7] border-[#506F57]"
                      : "bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60"
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center shrink-0">
                    <Crown className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C342C]">
                      Perangkat Pribadi Owner (1/{OWNER_PERSONAL_DEVICE_LIMIT})
                    </p>
                    <p className="text-[11px] text-[#526B65] mt-0.5">
                      Khusus akun Owner di perangkat ini (HP/Laptop pribadi).
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRegisterDeviceType("branch_pos")}
                  className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                    registerDeviceType === "branch_pos"
                      ? "bg-[#EAF3E7] border-[#506F57]"
                      : "bg-[#F6F5F0] border-[#DFE5DC] hover:bg-[#EAF3E7]/60"
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#506F57] text-[#FCFBF8] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C342C]">
                      Perangkat Cabang Utama (0/{OWNER_PERSONAL_DEVICE_LIMIT})
                    </p>
                    <p className="text-[11px] text-[#526B65] mt-0.5">
                      Untuk PC/Tablet operasional toko (Owner, Admin, Kasir).
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
          >
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-6 flex items-center justify-between gap-3">
          {step === 1 ? (
            <Link
              to="/welcome"
              className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setErrorMessage("");
                setStep((prev) => (prev === 3 ? 2 : 1));
              }}
              className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </button>
          )}

          {step === 1 && (
            <button
              type="button"
              onClick={handleNextFromStep1}
              disabled={!authUser || !isMfaDone}
              className="min-h-[46px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)]"
            >
              <span>Lanjut ke Detail Toko</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              onClick={handleNextFromStep2}
              className="min-h-[46px] px-5 rounded-xl bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)]"
            >
              <span>Lanjut ke Daftar Cabang</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              onClick={handleFinishRegistration}
              className="min-h-[46px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Selesai &amp; Masuk Dashboard</span>
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

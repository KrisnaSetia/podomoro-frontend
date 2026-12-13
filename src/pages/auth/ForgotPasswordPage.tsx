import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { PLATFORM_INFO } from '@/src/data/accounts';

export function ForgotPasswordPage() {
  const { allUsers, resetPasswordByIdentifier } = useSettings();
  const { showToast } = useUiFeedback();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [identifier, setIdentifier] = useState('');
  const [matchedLabel, setMatchedLabel] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const issueOtp = (targetLabel: string) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    showToast(
      'info',
      `Kode verifikasi demo untuk ${targetLabel}: ${code} (berlaku untuk sesi ini).`
    );
  };

  const handleRequestCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = identifier.trim().toLowerCase();
    if (!cleaned) {
      setErrorMessage('Masukkan username atau email yang terdaftar.');
      return;
    }

    const found = allUsers.find(
      (u) =>
        u.username.toLowerCase() === cleaned ||
        u.email?.toLowerCase() === cleaned
    );

    if (!found) {
      const msg = 'Akun dengan username atau email tersebut tidak ditemukan.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    setErrorMessage('');
    const label = found.email ?? found.username;
    setMatchedLabel(label);
    issueOtp(label);
    setStep(2);
  };

  const handleResetPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (otpInput.trim() !== generatedOtp) {
      const msg = 'Kode verifikasi 6 digit tidak sesuai. Periksa kembali kode demo di notifikasi.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    if (newPassword.trim().length < 6) {
      const msg = 'Password baru minimal 6 karakter.';
      setErrorMessage(msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = 'Konfirmasi password tidak cocok dengan password baru.';
      setErrorMessage(msg);
      return;
    }

    const res = resetPasswordByIdentifier(identifier, newPassword);
    if (!res.ok) {
      setErrorMessage(res.error ?? 'Gagal memperbarui password.');
      showToast('error', res.error ?? 'Gagal memperbarui password.');
      return;
    }

    showToast(
      'success',
      'Password berhasil diperbarui. Silakan masuk dengan password baru Anda.'
    );
    navigate('/login', { replace: true });
  };

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Lupa Password"
        className="w-full max-w-[440px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center mb-3 shadow-[0_6px_16px_-4px_rgba(28,52,44,0.3)]">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#506F57]">
            {PLATFORM_INFO.name}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#1C342C]">
            Atur Ulang Password
          </h1>
          <p className="mt-1 text-xs text-[#526B65]">
            {step === 1
              ? 'Masukkan username atau email terdaftar untuk menerima kode verifikasi.'
              : `Masukkan kode 6 digit yang dikirim ke ${matchedLabel} dan buat password baru.`}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="mb-6 flex items-center justify-center gap-2 text-xs font-semibold">
          <span
            className={`px-3 py-1 rounded-full border ${
              step === 1
                ? 'bg-[#1C342C] text-[#FCFBF8] border-[#1C342C]'
                : 'bg-[#EAF3E7] text-[#1C342C] border-[#A9CD9E]'
            }`}
          >
            1. Cari Akun
          </span>
          <span className="h-px w-6 bg-[#DFE5DC]" aria-hidden="true" />
          <span
            className={`px-3 py-1 rounded-full border ${
              step === 2
                ? 'bg-[#1C342C] text-[#FCFBF8] border-[#1C342C]'
                : 'bg-[#F6F5F0] text-[#6F866C] border-[#DFE5DC]'
            }`}
          >
            2. Verifikasi &amp; Password Baru
          </span>
        </div>

        {step === 1 ? (
          <form onSubmit={handleRequestCode} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="forgot-identifier"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Username atau Email Terdaftar
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="forgot-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Contoh: admin atau admin@lokapos.id"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] transition-colors"
                />
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm rounded-xl shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] transition-colors cursor-pointer"
            >
              Kirim Kode Verifikasi
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <div className="rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#1C342C]">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#506F57] shrink-0" />
                <span className="truncate">
                  Kode demo aktif: <strong className="font-mono">{generatedOtp}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => issueOtp(matchedLabel)}
                className="font-bold text-[#1C342C] hover:underline shrink-0 cursor-pointer"
              >
                Kirim Ulang
              </button>
            </div>

            <div>
              <label
                htmlFor="forgot-otp"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Kode Verifikasi (6 Digit)
              </label>
              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan 6 digit kode"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.25em] text-center text-base font-bold placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-[#6F866C]/70 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
            </div>

            <div>
              <label
                htmlFor="forgot-new-password"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Password Baru (Min. 6 Karakter)
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="forgot-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[44px] pl-10 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-[#526B65] hover:text-[#1C342C] cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="forgot-confirm-password"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Konfirmasi Password Baru
              </label>
              <input
                id="forgot-confirm-password"
                type={showNewPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Ulangi password baru"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setErrorMessage('');
                }}
                className="min-h-[46px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] hover:bg-[#EFEFE8] text-[#435B4D] font-semibold text-sm cursor-pointer"
              >
                Ubah Akun
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[46px] bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-semibold text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Simpan Password Baru</span>
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-[#E8ECE5] text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#506F57] hover:text-[#1C342C] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Halaman Login</span>
          </Link>
        </div>
      </section>
    </main>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
} from 'lucide-react';
import { PurnaKasLogo } from '@/src/components/auth/PurnaKasLogo';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { PLATFORM_INFO } from '@/src/data/uiConstants';
import { supabase } from '@/src/services/supabaseClient';
import { extractAuthErrorMessage } from '@/src/utils/authErrors';

export function ForgotPasswordPage() {
  const { showToast } = useUiFeedback();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<'request' | 'sent' | 'reset'>(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.hash.includes('type=recovery') ||
        searchParams.get('type') === 'recovery')
    ) {
      return 'reset';
    }
    return 'request';
  });
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
      }
    });

    if (
      typeof window !== 'undefined' &&
      (window.location.hash.includes('type=recovery') ||
        searchParams.get('type') === 'recovery')
    ) {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          setMode('reset');
        }
      });
    }

    return () => subscription.unsubscribe();
  }, [searchParams]);

  const handleRequestRecoveryLink = async (
    event?: FormEvent<HTMLFormElement>
  ) => {
    event?.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setErrorMessage('Masukkan alamat email Owner yang terdaftar.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
        redirectTo: `${window.location.origin}/forgot-password`,
      });
      if (error) {
        const msg = extractAuthErrorMessage(error);
        setErrorMessage(msg);
        showToast('error', msg);
        return;
      }

      setMode('sent');
      showToast('info', `Tautan reset password dikirim ke ${cleaned}.`);
    } catch (err) {
      const msg = extractAuthErrorMessage(err);
      setErrorMessage(msg);
      showToast('error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword.trim().length < 8) {
      setErrorMessage('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak cocok dengan password baru.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        const msg = extractAuthErrorMessage(error);
        setErrorMessage(msg);
        showToast('error', msg);
        return;
      }

      await supabase.auth.signOut().catch(() => {});
      showToast(
        'success',
        'Password Owner berhasil diperbarui. Silakan login dengan password baru Anda.'
      );
      navigate('/login', { replace: true });
    } catch (err) {
      const msg = extractAuthErrorMessage(err);
      setErrorMessage(msg);
      showToast('error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Lupa Password"
        className="w-full max-w-[440px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <PurnaKasLogo className="w-12 h-12 mb-3" />
          <p className="text-xs font-bold uppercase tracking-wider text-[#506F57]">
            {PLATFORM_INFO.name}
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#1C342C]">
            Atur Ulang Password Owner
          </h1>
          <p className="mt-1 text-xs text-[#526B65]">
            {mode === 'request'
              ? 'Masukkan email Owner terdaftar untuk menerima tautan reset password.'
              : mode === 'sent'
                ? `Kami telah mengirim tautan pemulihan ke ${email}. Buka email Anda dan klik tautan tersebut.`
                : 'Buat password baru untuk akun Owner Anda.'}
          </p>
        </div>

        {mode === 'request' && (
          <form
            onSubmit={(e) => void handleRequestRecoveryLink(e)}
            className="space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="forgot-identifier"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Email Terdaftar <span className="text-red-500" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6F866C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="forgot-identifier"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Masukkan Email Owner"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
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
              className="w-full min-h-[46px] bg-[#506F57] hover:bg-[#435B4D] text-[#FCFBF8] font-semibold text-sm rounded-xl shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Mengirim Tautan...' : 'Kirim Tautan Reset Password'}
            </button>
          </form>
        )}

        {mode === 'sent' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#A9CD9E] bg-[#EAF3E7] p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#506F57] shrink-0 mt-0.5" />
              <div className="text-xs text-[#1C342C] space-y-1">
                <p className="font-bold">Tautan Pemulihan Terkirim</p>
                <p className="text-[#435B4D]">
                  Periksa kotak masuk atau folder spam pada <strong>{email}</strong>, lalu klik tautan di email untuk mengganti password.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMode('request');
                  setErrorMessage('');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[#DFE5DC] bg-[#F6F5F0] text-[#435B4D] text-xs font-semibold cursor-pointer"
              >
                Ganti Email
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleRequestRecoveryLink()}
                className="flex-1 min-h-[44px] rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Mengirim...' : 'Kirim Ulang Tautan'}
              </button>
            </div>
          </div>
        )}

        {mode === 'reset' && (
          <form
            onSubmit={(e) => void handleUpdatePassword(e)}
            className="space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="forgot-new-password"
                className="block text-sm font-medium text-[#435B4D] mb-1.5"
              >
                Password Baru (Min. 8 Karakter) <span className="text-red-500" aria-hidden="true">*</span>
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
                  placeholder="Minimal 8 karakter"
                  className="w-full min-h-[44px] pl-10 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword ? 'Sembunyikan password' : 'Lihat password'
                  }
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
                Konfirmasi Password Baru <span className="text-red-500" aria-hidden="true">*</span>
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
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] text-sm"
              />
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
              className="w-full min-h-[46px] bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Password Baru'}</span>
            </button>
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

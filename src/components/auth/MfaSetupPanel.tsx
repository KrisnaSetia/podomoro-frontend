import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { supabase } from '@/src/services/supabaseClient';
import { extractAuthErrorMessage } from '@/src/utils/authErrors';

interface MfaSetupPanelProps {
  onVerified: () => void;
  title?: string;
  subtitle?: string;
  completeLabel?: string;
}

export function MfaSetupPanel({
  onVerified,
  title = 'Aktivasi Autentikator (MFA)',
  subtitle = 'Pindai QR Code menggunakan Google Authenticator atau Authy, lalu masukkan 6 digit kode OTP.',
  completeLabel = 'Lanjutkan',
}: MfaSetupPanelProps) {
  const { showToast } = useUiFeedback();

  const [factorId, setFactorId] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secretKey, setSecretKey] = useState<string>('');
  const [otpCode, setOtpCode] = useState('');
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerifiedStep, setIsVerifiedStep] = useState(false);
  const [hasAuthenticator, setHasAuthenticator] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const initTotp = async () => {
    setIsLoadingQr(true);
    setErrorMsg('');
    setOtpCode('');
    setFactorId('');
    setQrDataUrl('');
    setSecretKey('');
    try {
      const { data: factorsData, error: listErr } =
        await supabase.auth.mfa.listFactors();
      if (listErr) {
        setErrorMsg(
          extractAuthErrorMessage(
            listErr,
            'Gagal memeriksa status MFA akun Anda.'
          )
        );
        return;
      }

      const verifiedTotp = factorsData?.totp?.find(
        (f) => f.status === 'verified'
      );
      if (verifiedTotp) {
        const { data: level, error } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error) throw error;
        if (level.currentLevel === 'aal2') {
          setIsVerifiedStep(true);
          onVerified();
        } else {
          setHasAuthenticator(true);
          setFactorId(verifiedTotp.id);
        }
        return;
      }

      // Bersihkan factor TOTP unverified yang tersisa agar tidak konflik saat enroll ulang
      const unverifiedTotps = (factorsData?.all ?? []).filter(
        (f) => f.factor_type === 'totp' && f.status === 'unverified'
      );
      for (const stale of unverifiedTotps) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        issuer: 'PurnaKas',
        friendlyName: `PurnaKas-${Date.now()}`,
      });
      if (error || !data) {
        setErrorMsg(
          extractAuthErrorMessage(
            error,
            'Gagal membuat QR MFA. Pastikan MFA TOTP aktif di Supabase Dashboard.'
          )
        );
        return;
      }

      setFactorId(data.id);
      setSecretKey(data.totp.secret ?? '');
      if (data.totp.uri) {
        const dataUrl = await QRCode.toDataURL(data.totp.uri, {
          width: 200,
          margin: 2,
          color: {
            dark: '#1C342C',
            light: '#FCFBF8',
          },
        });
        setQrDataUrl(dataUrl);
      } else if (data.totp.qr_code) {
        setQrDataUrl(data.totp.qr_code);
      }
    } catch (err) {
      setErrorMsg(
        extractAuthErrorMessage(
          err,
          'Gagal membuat QR MFA. Pastikan MFA TOTP aktif di Supabase Dashboard.'
        )
      );
    } finally {
      setIsLoadingQr(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => void initTotp(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVerifyOtp = async () => {
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (!factorId || cleanCode.length !== 6) {
      setErrorMsg('Masukkan 6 digit kode OTP dari aplikasi Authenticator.');
      return;
    }

    setIsVerifying(true);
    setErrorMsg('');
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });
      if (error) {
        const msg = extractAuthErrorMessage(
          error,
          'Kode OTP 6 digit tidak sesuai. Coba tunggu kode baru di Authenticator.'
        );
        setErrorMsg(msg);
        showToast('error', msg);
        return;
      }

      setIsVerifiedStep(true);
      setSecretKey('');
      setQrDataUrl('');
      showToast(
        'success',
        hasAuthenticator
          ? 'Kode berhasil diverifikasi.'
          : 'Autentikator MFA berhasil diaktifkan.'
      );
      onVerified();
    } catch (err) {
      const msg = extractAuthErrorMessage(
        err,
        'Kode OTP 6 digit tidak sesuai. Coba tunggu kode baru di Authenticator.'
      );
      setErrorMsg(msg);
      showToast('error', msg);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCopySecret = async () => {
    if (!secretKey) return;
    try {
      await navigator.clipboard.writeText(secretKey);
      showToast('success', 'Kunci rahasia TOTP disalin.');
    } catch {
      showToast('info', `Kunci TOTP: ${secretKey}`);
    }
  };

  if (isVerifiedStep) {
    return (
      <div className="rounded-2xl border border-[#A9CD9E] bg-[#EAF3E7] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-5 h-5 text-[#506F57] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1C342C]">
              Autentikator MFA Sudah Aktif
            </p>
            <p className="text-xs text-[#435B4D] truncate">
              Akun Anda telah terlindungi dengan kode OTP Authenticator.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onVerified}
          className="min-h-[40px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold shrink-0 cursor-pointer"
        >
          {completeLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#DFE5DC] bg-[#F6F5F0] p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#506F57] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[#1C342C]">
              {hasAuthenticator ? 'Verifikasi autentikator' : title}
            </h2>
            <p className="text-xs text-[#526B65] mt-0.5">
              {hasAuthenticator
                ? 'Masukkan 6 digit kode dari aplikasi autentikator yang sudah terhubung.'
                : subtitle}
            </p>
          </div>
        </div>
        {!hasAuthenticator && (
          <button
            type="button"
            onClick={() => void initTotp()}
            disabled={isLoadingQr || isVerifying}
            title="Muat ulang QR Code"
            className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] text-[#435B4D] text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingQr ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Muat Ulang</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        {!hasAuthenticator && (
          <div className="w-[180px] h-[180px] rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] flex items-center justify-center p-2 shrink-0">
            {isLoadingQr ? (
              <span className="text-xs font-medium text-[#6F866C]">
                Membuat QR...
              </span>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code MFA Authenticator"
                className="w-full h-full object-contain rounded-xl"
              />
            ) : (
              <span className="text-xs text-center text-[#6F866C] px-2">
                QR belum tersedia
              </span>
            )}
          </div>
        )}

        <div className="flex-1 min-w-0 w-full space-y-3">
          {secretKey && (
            <div className="rounded-xl border border-[#DFE5DC] bg-[#FCFBF8] p-2.5">
              <p className="text-[11px] font-semibold text-[#526B65] mb-1">
                Atau masukkan kunci manual:
              </p>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono font-bold text-[#1C342C] break-all">
                  {secretKey}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopySecret()}
                  aria-label="Salin kunci rahasia"
                  className="p-1.5 rounded-lg hover:bg-[#EAF3E7] text-[#506F57] shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="mfa-setup-otp"
              className="block text-xs font-semibold text-[#435B4D] mb-1.5"
            >
              Kode OTP 6 Digit dari Authenticator
            </label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <div className="relative flex-1 min-w-[140px]">
                <KeyRound className="w-4 h-4 text-[#6F866C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="mfa-setup-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="000000"
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] font-mono tracking-[0.25em] text-sm font-bold placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleVerifyOtp()}
                disabled={isVerifying || otpCode.length < 6 || !factorId}
                className="min-h-[42px] px-4 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isVerifying ? 'Memverifikasi...' : 'Verifikasi'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}

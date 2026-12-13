import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { LoginForm } from '@/src/components/auth/LoginForm';
import { QuickFillAccountList } from '@/src/components/auth/QuickFillAccountList';
import { useSettings } from '@/src/context/SettingsContext';
import { useUiFeedback } from '@/src/context/UiFeedbackContext';
import { PLATFORM_INFO } from '@/src/data/accounts';
import type { UserAccount } from '@/src/types/auth';

interface LoginPageProps {
  onLoginSuccess: (user: UserAccount) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const { allUsers } = useSettings();
  const { showToast } = useUiFeedback();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedIdentifier = username.trim().toLowerCase();
    if (!trimmedIdentifier || !password) {
      const msg = 'Username/email dan password wajib diisi.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    const matchedUser = allUsers.find(
      (account) =>
        (account.username.toLowerCase() === trimmedIdentifier ||
          account.email?.toLowerCase() === trimmedIdentifier) &&
        account.password === password
    );

    if (!matchedUser) {
      const msg = 'Username/email atau password salah. Silakan periksa kembali.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    if (!matchedUser.isActive) {
      const msg =
        'Akun ini sedang dinonaktifkan oleh Admin. Hubungi pemilik toko.';
      setErrorMessage(msg);
      showToast('error', msg);
      return;
    }

    setErrorMessage('');
    showToast('success', `Selamat datang, ${matchedUser.fullName}.`);
    onLoginSuccess(matchedUser);
  };

  const handleFillDemoAccount = (account: UserAccount) => {
    setUsername(account.username);
    setPassword(account.password);
    setErrorMessage('');
  };

  const activeUsersForQuickFill = allUsers.filter((u) => u.isActive);

  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Login"
        className="w-full max-w-[440px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-12 h-12 rounded-xl bg-[#1C342C] text-[#FCFBF8] flex items-center justify-center mb-3.5 shadow-[0_6px_16px_-4px_rgba(28,52,44,0.3)]">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C342C]">
            {PLATFORM_INFO.name}
          </h1>
          <p className="mt-1 text-xs text-[#526B65]">
            {PLATFORM_INFO.tagline}
          </p>
        </div>

        <LoginForm
          username={username}
          password={password}
          showPassword={showPassword}
          errorMessage={errorMessage}
          onUsernameChange={(value) => {
            setUsername(value);
            if (errorMessage) setErrorMessage('');
          }}
          onPasswordChange={(value) => {
            setPassword(value);
            if (errorMessage) setErrorMessage('');
          }}
          onToggleShowPassword={() => setShowPassword((prev) => !prev)}
          onSubmit={handleSubmit}
        />

        <div className="mt-5 text-center text-sm text-[#526B65]">
          Belum punya toko?{' '}
          <Link
            to="/register"
            className="font-bold text-[#1C342C] hover:text-[#506F57] hover:underline transition-colors"
          >
            Daftar Sekarang
          </Link>
        </div>

        <QuickFillAccountList
          accounts={activeUsersForQuickFill}
          selectedUsername={username}
          onSelectAccount={handleFillDemoAccount}
        />
      </section>
    </main>
  );
}

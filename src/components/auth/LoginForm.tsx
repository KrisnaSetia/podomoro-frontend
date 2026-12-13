import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

interface LoginFormProps {
  username: string;
  password: string;
  showPassword: boolean;
  errorMessage: string;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onToggleShowPassword: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function LoginForm({
  username,
  password,
  showPassword,
  errorMessage,
  onUsernameChange,
  onPasswordChange,
  onToggleShowPassword,
  onSubmit,
}: LoginFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <label
          htmlFor="login-username"
          className="block text-sm font-medium text-[#435B4D] mb-1.5"
        >
          Username atau Email
        </label>
        <input
          id="login-username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          placeholder="Masukkan username atau email"
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] transition-colors"
        />
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-[#435B4D]"
          >
            Password
          </label>
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-[#506F57] hover:text-[#1C342C] hover:underline transition-colors"
          >
            Lupa Password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="Masukkan password"
            className="w-full min-h-[44px] pl-3.5 pr-12 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-[#1C342C] placeholder:text-[#6F866C]/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57] transition-colors"
          />
          <button
            type="button"
            onClick={onToggleShowPassword}
            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-[#526B65] hover:text-[#1C342C] rounded-r-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] cursor-pointer transition-colors"
          >
            {showPassword ? (
              <EyeOff className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Eye className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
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
        className="w-full min-h-[48px] bg-[#506F57] hover:bg-[#435B4D] active:bg-[#1C342C] text-[#FCFBF8] font-semibold text-base rounded-xl shadow-[0_6px_16px_-6px_rgba(28,52,44,0.35)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FCFBF8] cursor-pointer"
      >
        Masuk
      </button>
    </form>
  );
}

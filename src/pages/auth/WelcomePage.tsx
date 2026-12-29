import { Link } from 'react-router-dom';
import { LogIn, Store } from 'lucide-react';
import { PurnaKasLogo } from '@/src/components/auth/PurnaKasLogo';
import { PLATFORM_INFO } from '@/src/data/uiConstants';

export function WelcomePage() {
  return (
    <main className="min-h-screen w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <section
        aria-label="Halaman Selamat Datang PurnaKas"
        className="w-full max-w-[460px] bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] shadow-[0_18px_40px_-16px_rgba(28,52,44,0.14)] p-6 sm:p-9 text-center"
      >
        <div className="flex flex-col items-center">
          <PurnaKasLogo className="w-16 h-16 mb-4" />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C342C]">
            {PLATFORM_INFO.name}
          </h1>
          <p className="mt-2 text-sm text-[#526B65] max-w-[340px] leading-relaxed">
            {PLATFORM_INFO.tagline}
          </p>
        </div>

        <div className="mt-8 space-y-3">
          <Link
            to="/register"
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-[0_8px_18px_-6px_rgba(28,52,44,0.34)] transition-colors"
          >
            <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Register Toko</span>
          </Link>

          <Link
            to="/login"
            className="w-full min-h-[48px] px-5 rounded-xl border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C] font-bold text-sm inline-flex items-center justify-center gap-2.5 transition-colors"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Login</span>
          </Link>
        </div>
      </section>
    </main>
  );
}

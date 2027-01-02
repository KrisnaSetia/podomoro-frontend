import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { PurnaKasLogo } from '@/src/components/auth/PurnaKasLogo';

interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[#E4EAE1] ${className}`.trim()}
    />
  );
}

interface FullScreenLoaderProps {
  title: string;
  subtitle?: string;
  isError?: boolean;
  actions?: ReactNode;
}

export function FullScreenLoader({
  title,
  subtitle,
  isError = false,
  actions,
}: FullScreenLoaderProps) {
  return (
    <main className="min-h-dvh w-full bg-[#F6F5F0] flex items-center justify-center p-4 sm:p-6">
      <div
        role={isError ? 'alert' : 'status'}
        aria-live="polite"
        className="w-full max-w-[380px] rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] shadow-[0_14px_34px_-14px_rgba(28,52,44,0.12)] p-6 sm:p-7 flex flex-col items-center text-center gap-3.5"
      >
        <PurnaKasLogo className="w-12 h-12" />

        <div className="inline-flex items-center justify-center gap-2 text-[#1C342C]">
          {isError ? (
            <AlertCircle
              className="w-5 h-5 text-red-600 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Loader2
              className="w-5 h-5 text-[#506F57] animate-spin shrink-0"
              aria-hidden="true"
            />
          )}
          <p className="text-sm sm:text-base font-bold tracking-tight">
            {title}
          </p>
        </div>

        {subtitle && (
          <p className="text-xs text-[#526B65] leading-relaxed max-w-[300px]">
            {subtitle}
          </p>
        )}

        {actions && (
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5 w-full">
            {actions}
          </div>
        )}
      </div>
    </main>
  );
}

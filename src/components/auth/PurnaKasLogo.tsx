interface PurnaKasLogoProps {
  className?: string;
}

export function PurnaKasLogo({ className = 'w-12 h-12' }: PurnaKasLogoProps) {
  return (
    <div
      className={`${className} rounded-xl bg-[#FCFBF8] border border-[#DFE5DC] flex items-center justify-center p-1.5 shadow-[0_6px_16px_-4px_rgba(28,52,44,0.16)] shrink-0 overflow-hidden`}
      aria-hidden="true"
    >
      <img
        src="/favicon.png"
        alt="PurnaKas"
        className="w-full h-full object-contain"
      />
    </div>
  );
}

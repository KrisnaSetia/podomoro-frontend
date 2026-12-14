import { ShoppingCart, Warehouse } from 'lucide-react';
import { PurnaKasLogo } from '@/src/components/auth/PurnaKasLogo';
import { ModuleCard } from '@/src/components/home/ModuleCard';
import { PLATFORM_INFO } from '@/src/data/accounts';
import type { ActiveModule, UserAccount } from '@/src/types/auth';

interface ModuleSelectPageProps {
  user: UserAccount;
  isOnline: boolean;
  onSelectModule: (module: Exclude<ActiveModule, 'menu'>) => void;
}

export function ModuleSelectPage({
  user,
  isOnline,
  onSelectModule,
}: ModuleSelectPageProps) {
  const isAdmin = user.role === 'admin';

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col items-center justify-between p-4 sm:p-8 gap-6">
      <div className="flex-1 flex flex-wrap items-center justify-center gap-4 sm:gap-8 w-full">
        {/* Kartu 1: Kasir / POS (Aksen Hijau Sage Cerah) */}
        <ModuleCard
          title="Kasir / POS"
          description="Transaksi penjualan dan cetak struk"
          buttonLabel="Buka Kasir"
          icon={<ShoppingCart className="w-7 h-7" aria-hidden="true" />}
          accent="sage"
          onSelect={() => onSelectModule('pos')}
        />

        {/* Kartu 2: Pengelolaan & Laporan (Khusus Admin, Aksen Hijau Tua Hutan) */}
        {isAdmin && (
          <ModuleCard
            title="Pengelolaan & Laporan"
            description="Kelola barang, stok, cabang, dan laporan"
            buttonLabel="Buka Pengelolaan"
            icon={<Warehouse className="w-7 h-7" aria-hidden="true" />}
            accent="forest"
            disabled={!isOnline}
            onSelect={() => onSelectModule('management')}
          />
        )}
      </div>

      <footer className="inline-flex items-center gap-2 text-xs text-[#6F866C]">
        <PurnaKasLogo className="w-5 h-5 rounded-md shadow-none" />
        <span>
          <strong className="font-bold text-[#435B4D]">
            {PLATFORM_INFO.name}
          </strong>{' '}
          — {PLATFORM_INFO.tagline}
        </span>
      </footer>
    </main>
  );
}

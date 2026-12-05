import { ShoppingCart, Warehouse } from 'lucide-react';
import { ModuleCard } from '@/src/components/home/ModuleCard';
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
    <main className="flex-1 w-full max-w-[1440px] mx-auto flex items-center justify-center p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8 w-full">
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
    </main>
  );
}

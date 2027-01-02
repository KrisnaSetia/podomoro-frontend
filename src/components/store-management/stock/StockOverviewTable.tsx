import { memo, useMemo } from 'react';
import { History, Search, X } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { SelectDropdown } from '@/src/components/SelectDropdown';
import {
  StockMovementHistoryCard,
  type StockMovementPagination,
} from '@/src/components/store-management/stock/StockMovementHistoryCard';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';
import type { Product, StockMovement } from '@/src/types/pos';
import {
  formatMultiUnitStock,
  formatStockBaseWithUnits,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

interface StockOverviewTableProps {
  products: Product[];
  selectedProductId: string | null;
  selectedProduct: Product | null;
  movements: StockMovement[];
  isMovementsLoading?: boolean;
  movementsPagination?: StockMovementPagination;
  ledgerBranchFilter: 'ALL' | BranchId;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelectProduct: (productId: string | null) => void;
  onChangeBranchFilter: (branch: 'ALL' | BranchId) => void;
}

export const StockOverviewTable = memo(function StockOverviewTable({
  products,
  selectedProductId,
  selectedProduct,
  movements,
  isMovementsLoading = false,
  movementsPagination,
  ledgerBranchFilter,
  searchQuery,
  onSearchChange,
  onSelectProduct,
  onChangeBranchFilter,
}: StockOverviewTableProps) {
  const { activeBranches } = useSettings();

  const columns = useMemo<DataTableColumn<Product>[]>(
    () => [
      {
        id: 'product',
        header: 'Produk',
        headerClassName: 'py-3 px-4',
        cellClassName: 'py-3 px-4',
        renderCell: (prod) => (
          <div className="flex items-center gap-2.5">
            <ProductThumbnail
              imageUrl={prod.imageUrl}
              name={prod.name}
              size="xs"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1C342C]">{prod.name}</p>
              <p className="text-[11px] text-[#6F866C]">{prod.category}</p>
            </div>
          </div>
        ),
      },
      ...activeBranches.map((b) => ({
        id: `branch-${b.id}`,
        header: b.name,
        headerClassName: 'py-3 px-3',
        cellClassName: 'py-3 px-3 whitespace-nowrap',
        renderCell: (prod: Product) => {
          const low = (prod.stockByBranch[b.id] ?? 0) <= prod.minStockBase;
          return (
            <span
              className={`font-semibold ${
                low ? 'text-amber-800 font-bold' : 'text-[#1C342C]'
              }`}
            >
              {formatMultiUnitStock(prod, b.id)}
            </span>
          );
        },
      })),
      {
        id: 'total',
        header: 'Total',
        align: 'right',
        headerClassName: 'py-3 px-4',
        cellClassName:
          'py-3 px-4 text-right font-extrabold text-[#506F57] whitespace-nowrap',
        renderCell: (prod) =>
          formatStockBaseWithUnits(getTotalStockAllBranches(prod), prod),
      },
    ],
    [activeBranches]
  );

  const toolbar = (
    <div className="p-3.5 border-b border-[#DFE5DC] bg-[#F6F5F0] flex flex-wrap items-center justify-between gap-2.5">
      <p className="text-xs font-bold text-[#1C342C]">
        Klik baris barang untuk memeriksa Kartu Stok mutasi
      </p>
      <div className="relative flex-1 min-w-[220px] max-w-xs">
        <Search className="w-4 h-4 text-[#6F866C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari nama barang, merek, kategori..."
          className="w-full min-h-[40px] pl-9 pr-9 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-medium text-[#1C342C] focus:outline-none focus:ring-2 focus:ring-[#84AF78]/40 focus:border-[#506F57]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Hapus pencarian stok"
            className="w-7 h-7 rounded-lg text-[#526B65] hover:bg-[#F6F5F0] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <DataTable
      tableType="with-detail"
      data={products}
      columns={columns}
      getRowKey={(prod) => prod.id}
      toolbar={toolbar}
      headerRowClassName="bg-[#FCFBF8] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]"
      bodyClassName="divide-y divide-[#ECEFE9] text-xs"
      emptyState={
        <>
          Tidak ada barang yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;.
        </>
      }
      detail={{
        selectedRowKey: selectedProductId,
        selectedItem: selectedProduct,
        onSelectRowKey: onSelectProduct,
        panelWidth: 440,
        panelAriaLabel: 'Kartu Stok Mutasi',
        getHeaderLeading: (prod) => (
          <ProductThumbnail
            imageUrl={prod.imageUrl}
            name={prod.name}
            size="xs"
          />
        ),
        getTitle: () => (
          <span className="inline-flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#506F57]" />
            <span>Kartu Stok</span>
          </span>
        ),
        getSubtitle: (prod) => `${prod.name} · ${prod.category}`,
        getHeaderActions: () =>
          activeBranches.length > 1 ? (
            <SelectDropdown<'ALL' | BranchId>
              value={ledgerBranchFilter}
              onChange={(nextFilter) => onChangeBranchFilter(nextFilter)}
              ariaLabel="Filter cabang kartu stok"
              variant="surface"
              size="sm"
              align="right"
              options={[
                { value: 'ALL', label: 'Semua Cabang' },
                ...activeBranches.map((b) => ({
                  value: b.id,
                  label: b.name,
                })),
              ]}
              className="w-[148px]"
            />
          ) : null,
        renderBody: (prod) => (
          <StockMovementHistoryCard
            selectedProduct={prod}
            movements={movements}
            isLoading={isMovementsLoading}
            pagination={movementsPagination}
          />
        ),
      }}
    />
  );
});

import { memo, useMemo } from 'react';
import { Pencil, Power, Trash2 } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { ProductThumbnail } from '@/src/components/ProductThumbnail';
import { ProductDetailPanelContent } from '@/src/components/store-management/products/ProductDetailPanelContent';
import type { Product, Supplier, SupplierCompany } from '@/src/types/pos';
import {
  formatRupiah,
  formatStockBaseWithUnits,
  getPrimaryDisplayUnit,
  getTotalStockAllBranches,
} from '@/src/utils/posHelpers';

interface ProductTableProps {
  products: Product[];
  suppliers: Supplier[];
  supplierCompanies: SupplierCompany[];
  selectedProductId: string | null;
  selectedProduct: Product | null;
  canManageDelete: boolean;
  canDeleteProduct: (product: Product) => boolean;
  onSelectProduct: (productId: string | null) => void;
  onToggleActive: (product: Product) => void;
  onDelete: (product: Product) => void;
  onEdit: (product: Product) => void;
}

export const ProductTable = memo(function ProductTable({
  products,
  suppliers,
  supplierCompanies,
  selectedProductId,
  selectedProduct,
  canManageDelete,
  canDeleteProduct,
  onSelectProduct,
  onToggleActive,
  onDelete,
  onEdit,
}: ProductTableProps) {
  const columns = useMemo<DataTableColumn<Product>[]>(
    () => [
      {
        id: 'product',
        header: 'Produk',
        headerClassName: 'py-3.5 px-5',
        cellClassName: 'py-3.5 px-5',
        renderCell: (prod) => (
          <div className="flex items-center gap-3.5 min-w-[200px]">
            <ProductThumbnail
              imageUrl={prod.imageUrl}
              name={prod.name}
              size="sm"
            />
            <p className="font-bold text-[#1C342C] leading-snug">
              {prod.name}
            </p>
          </div>
        ),
      },
      {
        id: 'category',
        header: 'Kategori',
        headerClassName: 'py-3.5 px-4',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (prod) => (
          <span className="px-2.5 py-1 rounded-lg bg-[#EFEFE8] text-[#435B4D] text-xs font-semibold">
            {prod.category}
          </span>
        ),
      },
      {
        id: 'parentUnit',
        header: 'Satuan Kulakan',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (prod) =>
          prod.parentUnitConfig ? (
            <div>
              <p className="text-xs font-bold text-[#1C342C]">
                {prod.parentUnitConfig.parentUnitName}
              </p>
              <p className="text-[11px] text-[#6F866C] tabular-nums">
                {prod.parentUnitConfig.containedQtyPerParent}{' '}
                {prod.parentUnitConfig.containedUnitLabel}
              </p>
            </div>
          ) : (
            <span className="text-xs text-[#6F866C]">-</span>
          ),
      },
      {
        id: 'variants',
        header: 'Jumlah Varian',
        align: 'center',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (prod) => {
          const variantNames = Array.from(
            new Set(
              (prod.variants ?? []).map((v) => v.variantName).filter(Boolean)
            )
          );
          if (!prod.hasVariants || variantNames.length === 0) {
            return <span className="text-xs text-[#6F866C]">-</span>;
          }
          return (
            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-xs font-bold tabular-nums">
              {variantNames.length} Varian
            </span>
          );
        },
      },
      {
        id: 'price',
        header: 'Harga Jual Utama',
        align: 'right',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName: 'py-3.5 px-4 tabular-nums whitespace-nowrap',
        renderCell: (prod) => {
          const primaryUnit = getPrimaryDisplayUnit(prod);
          return (
            <>
              <p className="font-extrabold text-[#1C342C]">
                {formatRupiah(primaryUnit.price)}
                <span className="text-xs font-medium text-[#6F866C]">
                  {' '}
                  / {primaryUnit.shortLabel}
                </span>
              </p>
              <p className="text-[11px] text-[#506F57] font-semibold mt-0.5">
                {prod.isBulk
                  ? `Curah (${prod.units.length} Satuan)`
                  : prod.units.length > 1
                  ? `${prod.units.length} Tingkat Satuan`
                  : 'Satuan Tunggal'}
              </p>
            </>
          );
        },
      },
      {
        id: 'stock',
        header: 'Total Stok Gabungan',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (prod) => {
          const totalBase = getTotalStockAllBranches(prod);
          return (
            <>
              <p className="text-sm font-bold text-[#1C342C] tabular-nums">
                {formatStockBaseWithUnits(totalBase, prod)}
              </p>
              <p className="text-[11px] text-[#6F866C] mt-0.5">
                Gabungan 3 cabang
              </p>
            </>
          );
        },
      },
      {
        id: 'status',
        header: 'Status',
        align: 'right',
        headerClassName: 'py-3.5 px-4',
        cellClassName: 'py-3.5 px-4 whitespace-nowrap',
        renderCell: (prod) => {
          if (prod.isActive === false) {
            return (
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold">
                Non Aktif
              </span>
            );
          }
          if (prod.costStatus === 'pending') {
            return (
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold">
                Modal Belum Diatur
              </span>
            );
          }
          return (
            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#EAF3E7] border border-[#A9CD9E] text-[#1C342C] text-[11px] font-bold">
              Aktif
            </span>
          );
        },
      },
    ],
    []
  );

  return (
    <DataTable
      tableType="with-detail"
      data={products}
      columns={columns}
      getRowKey={(prod) => prod.id}
      getRowClassName={(prod) => (prod.isActive === false ? 'opacity-60' : '')}
      emptyState="Tidak ada barang yang cocok dengan pencarian Anda."
      detail={{
        selectedRowKey: selectedProductId,
        selectedItem: selectedProduct,
        onSelectRowKey: onSelectProduct,
        panelWidth: 520,
        panelAriaLabel: 'Detail Produk',
        getHeaderLeading: (prod) => (
          <ProductThumbnail
            imageUrl={prod.imageUrl}
            name={prod.name}
            size="sm"
          />
        ),
        getTitle: (prod) => prod.name,
        getHeaderBadges: (prod) => (
          <>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                prod.isActive === false
                  ? 'bg-[#EFEFE8] text-[#526B65] border border-[#D4DDD1]'
                  : 'bg-[#EAF3E7] text-[#1C342C] border border-[#A9CD9E]'
              }`}
            >
              {prod.isActive === false ? 'Nonaktif' : 'Aktif di Kasir'}
            </span>
            {prod.costStatus === 'pending' && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                Modal Belum Diatur
              </span>
            )}
          </>
        ),
        getSubtitle: (prod) => (
          <>
            Kategori{' '}
            <strong className="text-[#1C342C]">{prod.category}</strong> •
            Supplier{' '}
            <strong className="text-[#1C342C]">
              {!prod.supplierId
                ? 'Tanpa Supplier'
                : supplierCompanies.find((c) => c.id === prod.supplierId)?.name ??
                  suppliers.find(
                    (s) => s.id === prod.supplierId
                  )?.companyName ??
                  'Tanpa Supplier'}
            </strong>
            {prod.parentUnitConfig && (
              <>
                {' '}
                • Kulakan{' '}
                <strong className="text-[#1C342C]">
                  {prod.parentUnitConfig.parentUnitName} (
                  {prod.parentUnitConfig.containedQtyPerParent}{' '}
                  {prod.parentUnitConfig.containedUnitLabel})
                </strong>
              </>
            )}
          </>
        ),
        renderBody: (prod) => <ProductDetailPanelContent product={prod} />,
        renderFooter: (prod) => {
          const deletable = canDeleteProduct(prod);
          const deleteDisabledReason =
            'Produk sudah memiliki stok atau riwayat transaksi. Gunakan Nonaktifkan Produk.';
          return (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleActive(prod)}
                    className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      prod.isActive === false
                        ? 'border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]'
                        : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {prod.isActive === false
                        ? 'Aktifkan Kembali'
                        : 'Nonaktifkan Barang'}
                    </span>
                  </button>

                  {canManageDelete && (
                    <button
                      type="button"
                      disabled={!deletable}
                      onClick={() => onDelete(prod)}
                      title={
                        deletable
                          ? 'Hapus produk permanen'
                          : deleteDisabledReason
                      }
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                        deletable
                          ? 'border-red-300 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer'
                          : 'border-[#DFE5DC] bg-[#EFEFE8] text-[#6F866C] opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onEdit(prod)}
                  className="min-h-[42px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit Barang</span>
                </button>
              </div>

              {canManageDelete && !deletable && (
                <p className="text-[11px] font-medium text-[#6F866C]">
                  {deleteDisabledReason}
                </p>
              )}
            </div>
          );
        },
      }}
    />
  );
});

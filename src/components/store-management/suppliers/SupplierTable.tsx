import { memo, useCallback, useMemo } from 'react';
import { Building2, Pencil, Trash2 } from 'lucide-react';
import {
  DataTable,
  type DataTableColumn,
} from '@/src/components/DataTable';
import { SupplierDetailPanelContent } from '@/src/components/store-management/suppliers/SupplierDetailPanelContent';
import type { Product, Supplier } from '@/src/types/pos';

interface SupplierTableProps {
  suppliers: Supplier[];
  products: Product[];
  selectedSupplierId: string | null;
  selectedSupplier: Supplier | null;
  searchQuery: string;
  onSelectSupplier: (supplierId: string | null) => void;
  onEditSupplier: (supplier: Supplier) => void;
  onDeleteSupplier: (supplier: Supplier) => void;
}

export const SupplierTable = memo(function SupplierTable({
  suppliers,
  products,
  selectedSupplierId,
  selectedSupplier,
  searchQuery,
  onSelectSupplier,
  onEditSupplier,
  onDeleteSupplier,
}: SupplierTableProps) {
  const columns = useMemo<DataTableColumn<Supplier>[]>(
    () => [
      {
        id: 'salesName',
        header: 'Nama Sales',
        headerClassName: 'py-3.5 px-5',
        cellClassName: 'py-3.5 px-5 font-bold text-[#1C342C]',
        renderCell: (sup) => sup.salesName,
      },
      {
        id: 'companyName',
        header: 'Nama Perusahaan',
        headerClassName: 'py-3.5 px-4',
        cellClassName: 'py-3.5 px-4 font-semibold text-[#435B4D]',
        renderCell: (sup) => sup.companyName,
      },
      {
        id: 'whatsapp',
        header: 'No WhatsApp',
        headerClassName: 'py-3.5 px-4 whitespace-nowrap',
        cellClassName:
          'py-3.5 px-4 text-xs font-medium text-[#526B65] tabular-nums whitespace-nowrap',
        renderCell: (sup) => sup.whatsapp || '-',
      },
    ],
    []
  );

  const getSuppliedProducts = useCallback(
    (sup: Supplier) => {
      const companyKey = sup.companyId ?? sup.id;
      return products.filter((p) => p.supplierId === companyKey);
    },
    [products]
  );

  return (
    <DataTable
      tableType="with-detail"
      data={suppliers}
      columns={columns}
      getRowKey={(sup) => sup.id}
      emptyState={
        searchQuery.trim()
          ? `Tidak ada supplier yang cocok dengan "${searchQuery.trim()}".`
          : 'Belum ada data supplier.'
      }
      detail={{
        selectedRowKey: selectedSupplierId,
        selectedItem: selectedSupplier,
        onSelectRowKey: onSelectSupplier,
        panelWidth: 460,
        panelAriaLabel: 'Detail Supplier',
        getHeaderLeading: () => (
          <div className="w-10 h-10 rounded-xl bg-[#EAF3E7] border border-[#A9CD9E] text-[#506F57] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        ),
        getTitle: (sup) => sup.salesName,
        getSubtitle: (sup) => (
          <>
            <strong className="text-[#1C342C]">{sup.companyName}</strong>
            {sup.whatsapp ? ` · ${sup.whatsapp}` : ''}
          </>
        ),
        renderBody: (sup) => (
          <SupplierDetailPanelContent
            supplier={sup}
            suppliedProducts={getSuppliedProducts(sup)}
          />
        ),
        renderFooter: (sup) => (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => onDeleteSupplier(sup)}
              className="min-h-[42px] px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>

            <button
              type="button"
              onClick={() => onEditSupplier(sup)}
              className="min-h-[42px] px-5 rounded-xl bg-[#1C342C] hover:bg-[#27443A] text-[#FCFBF8] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Supplier</span>
            </button>
          </div>
        ),
      }}
    />
  );
});

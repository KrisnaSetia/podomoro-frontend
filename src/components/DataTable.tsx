import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DetailSlidePanel } from '@/src/components/DetailSlidePanel';
import { SkeletonBlock } from '@/src/components/LoadingState';
import { SelectDropdown } from '@/src/components/SelectDropdown';

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  align?: 'left' | 'right' | 'center';
  headerClassName?: string;
  cellClassName?: string;
  renderCell: (item: T) => ReactNode;
}

export interface DataTableDetailConfig<T> {
  selectedRowKey?: string | null;
  selectedItem?: T | null;
  onSelectRowKey?: (key: string | null) => void;
  panelWidth?: number;
  showChevron?: boolean;
  panelAriaLabel?: string;
  getTitle: (item: T) => ReactNode;
  getSubtitle?: (item: T) => ReactNode;
  getHeaderLeading?: (item: T) => ReactNode;
  getHeaderBadges?: (item: T) => ReactNode;
  getHeaderActions?: (item: T, controls: { close: () => void }) => ReactNode;
  renderBody: (item: T, controls: { close: () => void }) => ReactNode;
  renderFooter?: (item: T, controls: { close: () => void }) => ReactNode;
}

export interface DataTablePaginationConfig {
  page: number;
  pageSize: number;
  totalItems?: number;
  hasNextPage?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: number[];
  isLoading?: boolean;
}

interface DataTableBaseProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (item: T) => string;
  getRowClassName?: (item: T, isSelected: boolean) => string;
  toolbar?: ReactNode;
  emptyState?: ReactNode;
  tableClassName?: string;
  headerRowClassName?: string;
  bodyClassName?: string;
  isLoading?: boolean;
  loadingRowCount?: number;
  pagination?: DataTablePaginationConfig;
  defaultPageSize?: number;
  disableClientPagination?: boolean;
}

export type DataTableProps<T> =
  | (DataTableBaseProps<T> & {
      tableType: 'table-only';
      detail?: never;
    })
  | (DataTableBaseProps<T> & {
      tableType: 'with-detail';
      detail: DataTableDetailConfig<T>;
    });

function getAlignClass(align: 'left' | 'right' | 'center' | undefined): string {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

function hasBlockingModalOpen(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.querySelector('.receipt-modal-overlay')) return true;
  if (
    document.querySelector('[role="dialog"]:not([data-detail-slide-panel="true"])')
  ) {
    return true;
  }
  if (document.querySelector('.fixed.inset-0.z-50')) return true;
  return false;
}

interface DataTableRowProps<T> {
  item: T;
  rowKey: string;
  columns: DataTableColumn<T>[];
  isSelected: boolean;
  isInteractive: boolean;
  showChevron: boolean;
  customRowClassName?: string;
  onRowSelect?: (rowKey: string) => void;
}

function DataTableRowInner<T>({
  item,
  rowKey,
  columns,
  isSelected,
  isInteractive,
  showChevron,
  customRowClassName,
  onRowSelect,
}: DataTableRowProps<T>) {
  const handleClick = (event: React.MouseEvent<HTMLTableRowElement>) => {
    if (!isInteractive || !onRowSelect) return;
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, label, [data-row-click-ignore="true"]'
      )
    ) {
      return;
    }
    onRowSelect(rowKey);
  };

  const stateClass = isInteractive
    ? isSelected
      ? 'cursor-pointer bg-[#EAF3E7]/85 shadow-[inset_3px_0_0_#1C342C]'
      : 'cursor-pointer hover:bg-[#F6F5F0]/75'
    : 'hover:bg-[#F6F5F0]/60';

  return (
    <tr
      data-row-key={rowKey}
      onClick={handleClick}
      aria-selected={isInteractive ? isSelected : undefined}
      className={`transition-colors ${stateClass} ${customRowClassName ?? ''}`}
    >
      {columns.map((col) => (
        <td
          key={col.id}
          className={`py-3.5 px-4 ${getAlignClass(col.align)} ${
            col.cellClassName ?? ''
          }`}
        >
          {col.renderCell(item)}
        </td>
      ))}
      {isInteractive && showChevron && (
        <td className="py-3.5 pr-3.5 pl-1 w-8 text-right whitespace-nowrap">
          <ChevronRight
            className={`w-4 h-4 inline-block transition-transform duration-150 ${
              isSelected
                ? 'text-[#1C342C] translate-x-0.5'
                : 'text-[#6F866C]/70'
            }`}
            aria-hidden="true"
          />
        </td>
      )}
    </tr>
  );
}

const DataTableRow = memo(DataTableRowInner) as typeof DataTableRowInner;

export function DataTable<T>(props: DataTableProps<T>) {
  const {
    tableType,
    data,
    columns,
    getRowKey,
    getRowClassName,
    toolbar,
    emptyState,
    tableClassName,
    headerRowClassName,
    bodyClassName,
    isLoading = false,
    loadingRowCount = 5,
    pagination,
    defaultPageSize = 20,
    disableClientPagination = false,
  } = props;

  const useClientPagination = !pagination && !disableClientPagination;
  const [clientPage, setClientPage] = useState(1);
  const [clientPageSize, setClientPageSize] = useState(defaultPageSize);
  const clientTotalPages = Math.max(1, Math.ceil(data.length / clientPageSize));
  const safeClientPage = Math.min(clientPage, clientTotalPages);

  useEffect(() => {
    if (useClientPagination && clientPage > clientTotalPages) {
      setClientPage(clientTotalPages);
    }
  }, [useClientPagination, clientPage, clientTotalPages]);

  const visibleData = useMemo(() => {
    if (!useClientPagination) return data;
    const start = (safeClientPage - 1) * clientPageSize;
    return data.slice(start, start + clientPageSize);
  }, [useClientPagination, data, safeClientPage, clientPageSize]);

  const effectivePagination: DataTablePaginationConfig | undefined = useMemo(() => {
    if (pagination) return pagination;
    if (!useClientPagination) return undefined;
    return {
      page: safeClientPage,
      pageSize: clientPageSize,
      totalItems: data.length,
      hasNextPage: safeClientPage < clientTotalPages,
      pageSizeOptions: [10, 20, 50],
      onPageChange: (nextPage) => setClientPage(nextPage),
      onPageSizeChange: (nextSize) => {
        setClientPageSize(nextSize);
        setClientPage(1);
      },
      isLoading,
    };
  }, [
    pagination,
    useClientPagination,
    data.length,
    clientTotalPages,
    safeClientPage,
    clientPageSize,
    isLoading,
  ]);

  const isWithDetail = tableType === 'with-detail';
  const detailConfig = isWithDetail ? props.detail : undefined;
  const isControlled =
    isWithDetail && detailConfig?.selectedRowKey !== undefined;

  const [internalSelectedKey, setInternalSelectedKey] = useState<string | null>(
    null
  );
  const activeKey = isWithDetail
    ? isControlled
      ? detailConfig?.selectedRowKey ?? null
      : internalSelectedKey
    : null;

  const setSelectedKey = useCallback(
    (nextKey: string | null) => {
      if (!isWithDetail || !detailConfig) return;
      if (isControlled) {
        detailConfig.onSelectRowKey?.(nextKey);
      } else {
        setInternalSelectedKey(nextKey);
        detailConfig.onSelectRowKey?.(nextKey);
      }
    },
    [isWithDetail, isControlled, detailConfig]
  );

  const handleRowSelect = useCallback(
    (rowKey: string) => {
      setSelectedKey(activeKey === rowKey ? null : rowKey);
    },
    [activeKey, setSelectedKey]
  );

  const closePanel = useCallback(() => {
    setSelectedKey(null);
  }, [setSelectedKey]);

  const matchedFromData = useMemo(() => {
    if (!isWithDetail || activeKey === null) return null;
    return data.find((item) => getRowKey(item) === activeKey) ?? null;
  }, [isWithDetail, activeKey, data, getRowKey]);

  const [retainedItem, setRetainedItem] = useState<{
    key: string;
    item: T;
  } | null>(null);

  const candidateItem =
    isWithDetail && activeKey !== null
      ? detailConfig?.selectedItem ?? matchedFromData
      : null;

  useEffect(() => {
    if (!isWithDetail || activeKey === null) {
      setRetainedItem(null);
      return;
    }
    if (candidateItem) {
      setRetainedItem({ key: activeKey, item: candidateItem });
    }
  }, [isWithDetail, activeKey, candidateItem]);

  const activeItem: T | null =
    isWithDetail && activeKey !== null
      ? candidateItem ??
        (retainedItem && retainedItem.key === activeKey
          ? retainedItem.item
          : null)
      : null;

  const tableBodyRef = useRef<HTMLTableSectionElement | null>(null);

  useEffect(() => {
    if (!isWithDetail || activeKey === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (hasBlockingModalOpen()) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closePanel();
        return;
      }

      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      if (visibleData.length === 0) return;

      event.preventDefault();
      const currentIdx = visibleData.findIndex(
        (item) => getRowKey(item) === activeKey
      );
      let nextIdx = 0;

      if (currentIdx === -1) {
        nextIdx = event.key === 'ArrowDown' ? 0 : visibleData.length - 1;
      } else if (event.key === 'ArrowDown') {
        nextIdx = Math.min(visibleData.length - 1, currentIdx + 1);
      } else {
        nextIdx = Math.max(0, currentIdx - 1);
      }

      const nextKey = getRowKey(visibleData[nextIdx]);
      if (nextKey !== activeKey) {
        setSelectedKey(nextKey);
      }

      const rowEl = tableBodyRef.current?.querySelector<HTMLElement>(
        `[data-row-key="${CSS.escape(nextKey)}"]`
      );
      rowEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWithDetail, activeKey, visibleData, getRowKey, closePanel, setSelectedKey]);

  const showChevron = isWithDetail
    ? detailConfig?.showChevron !== false
    : false;
  const colSpanCount = columns.length + (showChevron ? 1 : 0);

  const tableCard = (
    <div className="flex-1 min-w-0 bg-[#FCFBF8] rounded-2xl border border-[#DFE5DC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(28,52,44,0.1)] [contain:layout_style]">
      {toolbar}
      <div className="overflow-x-auto">
        <table
          className={`w-full text-left border-collapse ${tableClassName ?? ''}`}
        >
          <thead>
            <tr
              className={
                headerRowClassName ??
                'bg-[#F6F5F0] border-b border-[#DFE5DC] text-[11px] font-bold uppercase tracking-wider text-[#526B65]'
              }
            >
              {columns.map((col) => (
                <th
                  key={col.id}
                  className={`py-3 px-4 ${getAlignClass(col.align)} ${
                    col.headerClassName ?? ''
                  }`}
                >
                  {col.header}
                </th>
              ))}
              {showChevron && (
                <th className="py-3 pr-3.5 pl-1 w-8" aria-label="Detail" />
              )}
            </tr>
          </thead>
          <tbody
            ref={tableBodyRef}
            className={`divide-y divide-[#ECEFE9] text-sm ${
              bodyClassName ?? ''
            }`}
          >
            {isLoading ? (
              Array.from({ length: loadingRowCount }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} aria-hidden="true">
                  {columns.map((col, colIdx) => (
                    <td
                      key={col.id}
                      className={`py-3.5 px-4 ${getAlignClass(col.align)} ${
                        col.cellClassName ?? ''
                      }`}
                    >
                      <SkeletonBlock
                        className={`h-4 ${
                          colIdx === 0
                            ? 'w-32'
                            : col.align === 'right'
                              ? 'w-20 ml-auto'
                              : col.align === 'center'
                                ? 'w-16 mx-auto'
                                : 'w-24'
                        }`}
                      />
                    </td>
                  ))}
                  {showChevron && (
                    <td className="py-3.5 pr-3.5 pl-1 w-8">
                      <SkeletonBlock className="w-4 h-4 rounded-full ml-auto" />
                    </td>
                  )}
                </tr>
              ))
            ) : visibleData.length === 0 ? (
              <tr>
                <td
                  colSpan={colSpanCount}
                  className="py-10 px-4 text-center text-sm text-[#6F866C]"
                >
                  {emptyState ?? 'Tidak ada data ditemukan.'}
                </td>
              </tr>
            ) : (
              visibleData.map((item) => {
                const rowKey = getRowKey(item);
                const isSelected = isWithDetail && activeKey === rowKey;
                const customCls = getRowClassName
                  ? getRowClassName(item, isSelected)
                  : undefined;

                return (
                  <DataTableRow
                    key={rowKey}
                    item={item}
                    rowKey={rowKey}
                    columns={columns}
                    isSelected={isSelected}
                    isInteractive={isWithDetail}
                    showChevron={showChevron}
                    customRowClassName={customCls}
                    onRowSelect={isWithDetail ? handleRowSelect : undefined}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {effectivePagination && (() => {
        const {
          page,
          pageSize,
          totalItems,
          hasNextPage,
          onPageChange,
          onPageSizeChange,
          pageSizeOptions = [15, 25, 50],
          isLoading: isPaging = isLoading,
        } = effectivePagination;
        const totalPages =
          totalItems !== undefined
            ? Math.max(1, Math.ceil(totalItems / pageSize))
            : undefined;
        const canPrev = page > 1 && !isPaging;
        const canNext =
          !isPaging &&
          (hasNextPage !== undefined
            ? hasNextPage
            : totalPages !== undefined
              ? page < totalPages
              : false);
        const startItem =
          totalItems === 0 || visibleData.length === 0
            ? 0
            : (page - 1) * pageSize + 1;
        const endItem =
          totalItems !== undefined
            ? Math.min(page * pageSize, totalItems)
            : (page - 1) * pageSize + visibleData.length;

        return (
          <div className="px-4 py-3 border-t border-[#ECEFE9] bg-[#F6F5F0]/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-[#526B65]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-medium tabular-nums">
                {totalItems !== undefined ? (
                  totalItems === 0 ? (
                    '0 data'
                  ) : (
                    <>
                      Hasil{' '}
                      <strong className="text-[#1C342C]">
                        {startItem}–{endItem}
                      </strong>{' '}
                      dari{' '}
                      <strong className="text-[#1C342C]">{totalItems}</strong>{' '}
                      data
                    </>
                  )
                ) : (
                  <>
                    Halaman <strong className="text-[#1C342C]">{page}</strong>
                  </>
                )}
              </span>

              {onPageSizeChange && (
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[#6F866C]">Menampilkan:</span>
                  <SelectDropdown<string>
                    value={String(pageSize)}
                    onChange={(val) => onPageSizeChange(Number(val))}
                    disabled={isPaging}
                    variant="surface"
                    size="sm"
                    ariaLabel="Jumlah baris per halaman"
                    options={pageSizeOptions.map((n) => ({
                      value: String(n),
                      label: `${n} baris`,
                    }))}
                    className="w-[96px]"
                  />
                </div>
              )}
            </div>

            <div className="inline-flex items-center justify-between sm:justify-end gap-1.5">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => onPageChange(Math.max(1, page - 1))}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] font-semibold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>

              <span className="px-2.5 py-1 rounded-lg bg-[#FCFBF8] border border-[#DFE5DC] text-[#1C342C] font-bold tabular-nums whitespace-nowrap">
                {totalPages ? `${page} / ${totalPages}` : `Hal. ${page}`}
              </span>

              <button
                type="button"
                disabled={!canNext}
                onClick={() => onPageChange(page + 1)}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] font-semibold inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );

  if (!isWithDetail || !detailConfig) {
    return tableCard;
  }

  const controls = { close: closePanel };

  return (
    <div className="flex items-start min-w-0">
      {tableCard}

      <DetailSlidePanel
        isOpen={Boolean(activeItem)}
        onClose={closePanel}
        panelWidth={detailConfig.panelWidth ?? 460}
        ariaLabel={detailConfig.panelAriaLabel}
        title={activeItem ? detailConfig.getTitle(activeItem) : ''}
        subtitle={
          activeItem && detailConfig.getSubtitle
            ? detailConfig.getSubtitle(activeItem)
            : undefined
        }
        headerLeading={
          activeItem && detailConfig.getHeaderLeading
            ? detailConfig.getHeaderLeading(activeItem)
            : undefined
        }
        headerBadges={
          activeItem && detailConfig.getHeaderBadges
            ? detailConfig.getHeaderBadges(activeItem)
            : undefined
        }
        headerActions={
          activeItem && detailConfig.getHeaderActions
            ? detailConfig.getHeaderActions(activeItem, controls)
            : undefined
        }
        footer={
          activeItem && detailConfig.renderFooter
            ? detailConfig.renderFooter(activeItem, controls)
            : undefined
        }
      >
        {activeItem ? detailConfig.renderBody(activeItem, controls) : null}
      </DetailSlidePanel>
    </div>
  );
}

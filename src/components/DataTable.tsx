import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ChevronRight } from 'lucide-react';
import { DetailSlidePanel } from '@/src/components/DetailSlidePanel';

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
  } = props;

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

      if (data.length === 0) return;

      event.preventDefault();
      const currentIdx = data.findIndex((item) => getRowKey(item) === activeKey);
      let nextIdx = 0;

      if (currentIdx === -1) {
        nextIdx = event.key === 'ArrowDown' ? 0 : data.length - 1;
      } else if (event.key === 'ArrowDown') {
        nextIdx = Math.min(data.length - 1, currentIdx + 1);
      } else {
        nextIdx = Math.max(0, currentIdx - 1);
      }

      const nextKey = getRowKey(data[nextIdx]);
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
  }, [isWithDetail, activeKey, data, getRowKey, closePanel, setSelectedKey]);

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
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={colSpanCount}
                  className="py-10 px-4 text-center text-sm text-[#6F866C]"
                >
                  {emptyState ?? 'Tidak ada data ditemukan.'}
                </td>
              </tr>
            ) : (
              data.map((item) => {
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

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface SelectDropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface SelectDropdownProps<T extends string = string> {
  value: T;
  options: SelectDropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  title?: string;
  placeholder?: string;
  leadingIcon?: ReactNode;
  variant?: 'pill' | 'soft' | 'surface';
  size?: 'sm' | 'md';
  menuAlign?: 'left' | 'right';
  align?: 'left' | 'right';
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  menuClassName?: string;
}

const VARIANT_CLASSES: Record<
  NonNullable<SelectDropdownProps['variant']>,
  string
> = {
  pill: 'rounded-full border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] shadow-[0_2px_8px_-4px_rgba(28,52,44,0.08)]',
  soft: 'rounded-full border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]',
  surface:
    'rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C]',
};

const SIZE_CLASSES: Record<NonNullable<SelectDropdownProps['size']>, string> = {
  sm: 'h-8 px-2.5 text-[11px] gap-1.5',
  md: 'h-10 px-3.5 text-xs gap-2',
};

export function SelectDropdown<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  title,
  placeholder = 'Pilih...',
  leadingIcon,
  variant = 'pill',
  size = 'md',
  menuAlign,
  align,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Cari...',
  className = '',
  menuClassName = '',
}: SelectDropdownProps<T>) {
  const effectiveAlign = align ?? menuAlign ?? 'left';
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const filteredOptions =
    searchable && searchQuery.trim()
      ? options.filter((opt) => {
          const q = searchQuery.trim().toLowerCase();
          return (
            opt.label.toLowerCase().includes(q) ||
            (opt.description ?? '').toLowerCase().includes(q)
          );
        })
      : options;

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const estimatedMenuHeight = Math.min(
      searchable ? 316 : 260,
      options.length * 40 + (searchable ? 64 : 16)
    );
    const spaceBelow = viewportH - rect.bottom;
    const spaceAbove = rect.top;
    const shouldFlipUp =
      spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    setOpenUpward(shouldFlipUp);

    const minWidth = Math.max(rect.width, 160);
    const maxWidth = Math.min(Math.max(340, rect.width), viewportW - 16);

    const style: CSSProperties = {
      position: 'fixed',
      minWidth: `${minWidth}px`,
      maxWidth: `${maxWidth}px`,
      zIndex: 90,
    };

    if (shouldFlipUp) {
      style.bottom = `${Math.max(8, viewportH - rect.top + 6)}px`;
    } else {
      style.top = `${Math.min(viewportH - 48, rect.bottom + 6)}px`;
    }

    if (effectiveAlign === 'right') {
      const rightOffset = Math.max(8, viewportW - rect.right);
      style.right = `${rightOffset}px`;
    } else {
      const maxLeft = Math.max(8, viewportW - minWidth - 8);
      style.left = `${Math.min(Math.max(8, rect.left), maxLeft)}px`;
    }

    setMenuStyle(style);
  }, [effectiveAlign, options.length, searchable]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return;
    }

    if (searchable) {
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleViewportChange = () => {
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [isOpen, updateMenuPosition]);

  const handleSelect = (option: SelectDropdownOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const menuPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel}
                style={menuStyle}
                initial={{
                  opacity: 0,
                  y: openUpward ? 4 : -4,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: openUpward ? 4 : -4,
                  scale: 0.98,
                }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
                className={`rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-1.5 shadow-[0_14px_32px_-8px_rgba(28,52,44,0.22)] ${
                  openUpward ? 'origin-bottom' : 'origin-top'
                } ${menuClassName}`}
              >
                <div className="max-h-60 overflow-y-auto space-y-0.5">
                  {searchable && (
                    <div className="sticky top-0 z-10 bg-[#FCFBF8] pb-1.5 mb-1 border-b border-[#ECEFE9]">
                      <div className="relative">
                        <Search
                          className="w-3.5 h-3.5 text-[#6F866C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          ref={searchInputRef}
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={searchPlaceholder}
                          className="w-full h-8 pl-8 pr-7 rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] text-xs font-medium text-[#1C342C] placeholder:text-[#6F866C]/70 focus:outline-none focus:ring-2 focus:ring-[#84AF78]/35 focus:border-[#506F57]"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              searchInputRef.current?.focus();
                            }}
                            aria-label="Hapus pencarian"
                            className="w-6 h-6 rounded-md text-[#526B65] hover:bg-[#EFEFE8] hover:text-[#1C342C] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {filteredOptions.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-[#6F866C] text-center">
                      {searchable && searchQuery.trim()
                        ? 'Tidak ada pilihan yang cocok'
                        : 'Belum ada pilihan tersedia'}
                    </div>
                  ) : (
                    filteredOptions.map((option) => {
                    const isSelected = option.value === value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={option.disabled}
                        onClick={() => handleSelect(option)}
                        className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2.5 transition-colors ${
                          option.disabled
                            ? 'opacity-45 cursor-not-allowed text-[#6F866C]'
                            : isSelected
                            ? 'bg-[#EAF3E7] text-[#1C342C] font-bold cursor-pointer'
                            : 'text-[#435B4D] font-medium hover:bg-[#F6F5F0] hover:text-[#1C342C] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate leading-snug">
                            {option.label}
                          </p>
                          {option.description && (
                            <p className="text-[10.5px] font-normal text-[#6F866C] truncate mt-0.5">
                              {option.description}
                            </p>
                          )}
                        </div>
                        {isSelected && (
                          <Check
                            className="w-3.5 h-3.5 text-[#506F57] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  }))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full font-semibold inline-flex items-center justify-between transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#506F57] ${
          VARIANT_CLASSES[variant]
        } ${SIZE_CLASSES[size]} ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        } ${isOpen ? 'border-[#506F57] ring-2 ring-[#84AF78]/35' : ''}`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {leadingIcon && (
            <span className="text-[#506F57] shrink-0 flex items-center">
              {leadingIcon}
            </span>
          )}
          <span
            className={`truncate ${
              selectedOption ? '' : 'text-[#6F866C] font-medium'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>

        <ChevronDown
          className={`w-3.5 h-3.5 text-[#506F57] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {menuPortal}
    </div>
  );
}

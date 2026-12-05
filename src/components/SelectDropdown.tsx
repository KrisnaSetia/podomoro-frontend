import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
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
  disabled?: boolean;
  className?: string;
  menuClassName?: string;
}

const VARIANT_CLASSES: Record<NonNullable<SelectDropdownProps['variant']>, string> = {
  pill: 'rounded-full border border-[#DFE5DC] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C] shadow-[0_2px_8px_-4px_rgba(28,52,44,0.08)]',
  soft: 'rounded-full border border-[#A9CD9E] bg-[#EAF3E7] hover:bg-[#DCECD7] text-[#1C342C]',
  surface: 'rounded-xl border border-[#D4DDD1] bg-[#FCFBF8] hover:bg-[#EAF3E7] hover:border-[#A9CD9E] text-[#1C342C]',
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
  menuAlign = 'left',
  disabled = false,
  className = '',
  menuClassName = '',
}: SelectDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (option: SelectDropdownOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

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
          <span className="truncate">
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

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className={`absolute top-full mt-1.5 z-50 min-w-full w-max max-w-[280px] rounded-2xl border border-[#DFE5DC] bg-[#FCFBF8] p-1.5 shadow-[0_14px_32px_-8px_rgba(28,52,44,0.2)] origin-top ${
              menuAlign === 'right' ? 'right-0' : 'left-0'
            } ${menuClassName}`}
          >
            <div className="max-h-60 overflow-y-auto space-y-0.5">
              {options.map((option) => {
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
                      <p className="truncate leading-snug">{option.label}</p>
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
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

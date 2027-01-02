import { Building2 } from 'lucide-react';
import {
  SelectDropdown,
  type SelectDropdownOption,
} from '@/src/components/SelectDropdown';
import { useSettings } from '@/src/context/SettingsContext';
import type { BranchId } from '@/src/types/auth';

export type BranchFilterValue = 'ALL' | BranchId;

interface BranchFilterDropdownProps {
  value: BranchFilterValue;
  onChange: (value: BranchFilterValue) => void;
  className?: string;
}

export function BranchFilterDropdown({
  value,
  onChange,
  className = '',
}: BranchFilterDropdownProps) {
  const { activeBranches } = useSettings();
  const isSingleBranch = activeBranches.length <= 1;

  const options: SelectDropdownOption<BranchFilterValue>[] = isSingleBranch
    ? activeBranches.map((b) => ({
        value: b.id,
        label: b.name,
      }))
    : [
        { value: 'ALL', label: 'Semua Cabang' },
        ...activeBranches.map((b) => ({
          value: b.id,
          label: b.name,
        })),
      ];

  const effectiveValue: BranchFilterValue = isSingleBranch
    ? (activeBranches[0]?.id ?? 'ALL')
    : value;

  return (
    <SelectDropdown<BranchFilterValue>
      value={effectiveValue}
      options={options}
      onChange={onChange}
      disabled={isSingleBranch}
      searchable={!isSingleBranch}
      searchPlaceholder="Cari cabang..."
      placeholder="Pilih cabang"
      ariaLabel="Filter cabang"
      leadingIcon={<Building2 className="w-4 h-4" aria-hidden="true" />}
      variant="surface"
      size="md"
      align="right"
      className={`w-full sm:w-[240px] shrink-0 ${className}`.trim()}
    />
  );
}

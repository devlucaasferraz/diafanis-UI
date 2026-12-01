import { useEffect, useRef, useState } from 'react';
import { IoChevronBackOutline, IoChevronForwardOutline } from 'react-icons/io5';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/features/ui/dropdown-menu';
import { monthLabel, shiftMonth, todayCivil } from './utils';

export function MonthSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const selected = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const current = todayCivil().slice(0, 7);
  const months = [
    ...new Set([...options, value].filter((m) => m !== 'all' && m <= current)),
  ].sort((a, b) => b.localeCompare(a));
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      selected.current?.focus();
      selected.current?.scrollIntoView?.({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return (
    <>
      <button
        className="finance-month-arrow"
        aria-label="Mês anterior"
        onClick={() => onChange(shiftMonth(value, -1))}
      >
        <IoChevronBackOutline aria-hidden="true" size={16} />
      </button>
      <DropdownMenu onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <button
            className="finance-month-trigger"
            aria-label="Período"
            title="Escolher período"
          >
            {monthLabel(value)}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="prisma-theme finance-month-menu"
          align="center"
        >
          <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
            {['all', ...months].map((month) => (
              <DropdownMenuRadioItem
                key={month}
                value={month}
                ref={month === value ? selected : undefined}
              >
                {monthLabel(month)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        className="finance-month-arrow"
        aria-label="Mês seguinte"
        disabled={value !== 'all' && value >= current}
        onClick={() =>
          onChange(value === 'all' ? current : shiftMonth(value, 1))
        }
      >
        <IoChevronForwardOutline aria-hidden="true" size={16} />
      </button>
    </>
  );
}

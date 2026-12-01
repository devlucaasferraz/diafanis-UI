import { PageHeader } from '@/features/ui/page-header';
import { IoCalendarOutline } from 'react-icons/io5';
import {
  IoAddOutline,
  IoSyncOutline,
  IoChevronDownOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoCheckmarkOutline,
} from 'react-icons/io5';
import { Button } from '@/features/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/features/ui/dropdown-menu';
import type { CalendarView } from '../calendar-api.types';
import { monthLabel } from '../calendar-dates';
interface Props {
  date: Date;
  loading?: boolean;
  view: CalendarView;
  onView: (view: CalendarView) => void;
  onShift: (direction: number) => void;
  onCreate: () => void;
}
export function AgendaToolbar({
  date,
  view,
  loading = false,
  onView,
  onShift,
  onCreate,
}: Props) {
  return (
    <>
      <PageHeader
        title="Calendário"
        icon={IoCalendarOutline}
        actions={
          <>
            <Button
              onClick={onCreate}
              data-new-event
              variant="outline"
              className="agenda-new-event"
            >
              <IoAddOutline size={18} />
              Novo evento
            </Button>
          </>
        }
      />
      <div className="agenda-toolbar">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 aria-live="polite">{monthLabel(date)}</h2>
          <span className="agenda-update-indicator">
            {loading && (
              <span className="agenda-loading" role="status">
                <IoSyncOutline aria-hidden="true" />
                <span className="sr-only">Atualizando calendário…</span>
              </span>
            )}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={view === 'week' ? 'Semana anterior' : 'Mês anterior'}
            onClick={() => onShift(-1)}
          >
            <IoChevronBackOutline />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={view === 'week' ? 'Próxima semana' : 'Próximo mês'}
            onClick={() => onShift(1)}
          >
            <IoChevronForwardOutline />
          </Button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="agenda-view">
              {view === 'week' ? 'Semana' : 'Mês'}
              <IoChevronDownOutline />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="prisma-theme prisma-menu">
            {(['week', 'month'] as const).map((option) => (
              <DropdownMenuItem
                key={option}
                role="menuitemradio"
                aria-checked={view === option}
                onSelect={() => onView(option)}
              >
                {option === 'week' ? 'Semana' : 'Mês'}
                {option === view && <IoCheckmarkOutline className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}

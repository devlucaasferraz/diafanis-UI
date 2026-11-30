import {
  IoAddOutline,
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
interface Props {
  date: Date;
  view: CalendarView;
  onView: (view: CalendarView) => void;
  onShift: (direction: number) => void;
  onToday: () => void;
  onCreate: () => void;
}
export function AgendaToolbar({
  date,
  view,
  onView,
  onShift,
  onToday,
  onCreate,
}: Props) {
  return (
    <>
      <div className="agenda-heading">
        <h1>Calendário</h1>
        <Button onClick={onCreate} variant="outline">
          <IoAddOutline size={18} />
          Novo evento
        </Button>
      </div>
      <div className="agenda-toolbar">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 aria-live="polite">
            {new Intl.DateTimeFormat('pt-BR', {
              month: 'long',
              year: 'numeric',
            }).format(date)}
          </h2>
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
          <Button variant="outline" onClick={onToday}>
            Hoje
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

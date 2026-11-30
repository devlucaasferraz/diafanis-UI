import { useState, type ReactNode } from 'react';
import {
  IoCloseOutline,
  IoMailOutline,
  IoArrowUpOutline,
} from 'react-icons/io5';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from '@/features/ui/popover';
import { Button } from '@/features/ui/button';
import { useEventResponsible } from '../useEventResponsible';
import { Avatar, AvatarFallback } from '@/features/ui/avatar';
import { initials } from '@/shared/initials';
import type { AgendaEvent } from '../calendar-api.types';
import { eventTypeLabel } from '../event-types';
import { EventTypeIcon } from './EventTypeIcon';
import { longDate, eventTime, dateKey } from '../calendar-dates';
export function AgendaEventDetails({
  event,
  children,
}: {
  event: AgendaEvent;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const responsible = useEventResponsible(event.responsavel, open);
  const start = new Date(event.data_inicio),
    end = new Date(event.data_fim);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        className="prisma-theme agenda-details"
        align="start"
        side="right"
        collisionPadding={16}
        aria-label={event.titulo}
      >
        <div className="agenda-details-top">
          <EventTypeIcon type={event.tipo_evento} />
          <span>{eventTypeLabel(event.tipo_evento)}</span>
          <PopoverClose asChild>
            <Button variant="ghost" size="icon" aria-label="Fechar detalhes">
              <IoCloseOutline size={22} />
            </Button>
          </PopoverClose>
        </div>
        <h2>{event.titulo}</h2>
        {event.descricao && (
          <p className="agenda-description">{event.descricao}</p>
        )}
        <div className="agenda-details-date">
          <p>
            {longDate(start)}
            {dateKey(start) !== dateKey(end) && ` – ${longDate(end)}`}
          </p>
          <p>{eventTime(event)}</p>
        </div>
        {event.responsavel && (
          <div className="agenda-responsible">
            <Avatar className="h-9 w-9">
              <AvatarFallback>{initials(responsible)}</AvatarFallback>
            </Avatar>
            <span>{responsible}</span>
          </div>
        )}
        {event.prazo_id && (
          <p className="agenda-description">
            Alterações deste prazo são feitas no módulo Prazos.
          </p>
        )}
        <Button
          variant="ghost"
          className="agenda-reminder"
          disabled
          title="Disponível após a integração de lembretes"
        >
          <IoMailOutline size={21} />
          <span>Preparar lembrete</span>
          <IoArrowUpOutline size={20} className="rotate-45" />
        </Button>
      </PopoverContent>
    </Popover>
  );
}

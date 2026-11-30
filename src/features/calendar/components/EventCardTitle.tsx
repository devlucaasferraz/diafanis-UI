import type { AgendaEvent } from '../calendar-api.types';
import { EventTypeIcon } from './EventTypeIcon';
export function EventCardTitle({ event }: { event: AgendaEvent }) {
  return (
    <span className="agenda-card-title">
      <EventTypeIcon type={event.tipo_evento} size={14} />
      <strong>{event.titulo}</strong>
    </span>
  );
}

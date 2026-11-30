import type { AgendaEvent } from '../calendar-api.types';
import { dateKey, fullDateLabel } from '../calendar-dates';
import { AgendaEventDetails } from './AgendaEventDetails';

interface Props {
  columns: { day: Date; allDay: AgendaEvent[] }[];
  today: Date;
}

/** All-day events have their own rows and never consume timed-event lanes. */
export function AgendaAllDayRow({ columns, today }: Props) {
  const count = Math.max(0, ...columns.map(({ allDay }) => allDay.length));
  if (!count) return null;
  return (
    <div
      className="agenda-week-all-day"
      role="group"
      aria-label="Eventos de dia todo"
      style={{ height: Math.min(count, 2) * 24 + 8 }}
    >
      <div aria-hidden="true" />
      {columns.map(({ day, allDay }) => (
        <div
          className="agenda-all-day-cell"
          key={dateKey(day)}
          data-today={dateKey(day) === dateKey(today)}
        >
          {allDay.length > 0 && (
            <ul
              className="agenda-all-day-list"
              aria-label={`Eventos de ${fullDateLabel(day)}`}
            >
              {allDay.map((event) => (
                <li key={event.id}>
                  <AgendaEventDetails event={event}>
                    <button
                      className="agenda-all-day-event"
                      aria-label={`${event.titulo}, dia todo`}
                      title={event.titulo}
                    >
                      {event.titulo}
                    </button>
                  </AgendaEventDetails>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

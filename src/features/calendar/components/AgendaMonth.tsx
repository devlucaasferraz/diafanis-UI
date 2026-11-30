import { AgendaEventDetails } from './AgendaEventDetails';
import type { AgendaEvent } from '../calendar-api.types';
import { dateKey, occursOn, eventTime } from '../calendar-dates';
export function AgendaMonth({
  days,
  events,
  date,
  today,
  onCreate,
}: {
  days: Date[];
  events: AgendaEvent[];
  date: Date;
  today: Date;
  onCreate: (day: Date) => void;
}) {
  return (
    <div
      className="agenda-scroll"
      role="region"
      aria-label="Calendário mensal"
      tabIndex={0}
    >
      <div className="agenda-month">
        {days.slice(0, 7).map((day) => (
          <div className="agenda-month-label" key={dateKey(day)}>
            {new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(day)}
          </div>
        ))}
        {days.map((day, index) => {
          const outside =
            day.getMonth() !== date.getMonth() ||
            day.getFullYear() !== date.getFullYear();
          const isToday = dateKey(day) === dateKey(today);
          const showMonth = outside && (index === 0 || day.getDate() === 1);
          return (
            <div
              key={dateKey(day)}
              className="agenda-month-day"
              data-outside={outside}
              data-today={isToday}
            >
              <div className="agenda-day-date">
                <button
                  className="agenda-date"
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`Novo evento em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(day)}`}
                  onClick={() => onCreate(day)}
                >
                  {day.getDate()}
                </button>
                {showMonth && (
                  <span className="agenda-adjacent-month" aria-hidden="true">
                    {new Intl.DateTimeFormat('pt-BR', {
                      month: 'short',
                    }).format(day)}
                  </span>
                )}
              </div>
              {events
                .filter((event) => occursOn(event, day))
                .map((event) => (
                  <AgendaEventDetails key={event.id} event={event}>
                    <button
                      className="agenda-month-event"
                      title={`${eventTime(event)} · ${event.titulo}`}
                    >
                      <time>
                        {event.dia_inteiro
                          ? ''
                          : eventTime(event).split(' – ')[0]}
                      </time>{' '}
                      {event.titulo}
                    </button>
                  </AgendaEventDetails>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

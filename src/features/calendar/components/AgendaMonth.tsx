import { EventCardTitle } from './EventCardTitle';
import { useMemo } from 'react';
import { AgendaEventDetails } from './AgendaEventDetails';
import type { AgendaEvent } from '../calendar-api.types';
import {
  dateKey,
  eventTime,
  weekdayLabel,
  fullDateLabel,
  isSameMonth,
  indexEventsByDay,
} from '../calendar-dates';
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
  const currentMonth = isSameMonth(date, today);
  const indexed = useMemo(() => indexEventsByDay(events, days), [events, days]);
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
            {weekdayLabel(day)}
          </div>
        ))}
        {days.map((day) => {
          const outside = currentMonth && !isSameMonth(day, date);
          const isToday = currentMonth && dateKey(day) === dateKey(today);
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
                  aria-label={`Novo evento em ${fullDateLabel(day)}`}
                  onClick={() => onCreate(day)}
                >
                  {day.getDate()}
                </button>
              </div>
              {indexed.get(dateKey(day))!.map((event) => (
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
                    <EventCardTitle event={event} />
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

import { EventCardTitle } from './EventCardTitle';
import { useMemo } from 'react';
import { AgendaEventDetails } from './AgendaEventDetails';
import type { AgendaEvent } from '../calendar-api.types';
import {
  dateKey,
  eventTime,
  weekdayLabel,
  fullDateLabel,
  indexEventsByDay,
} from '../calendar-dates';
import { layoutDay, hoursForLayouts } from '../calendar-layout';
export function AgendaWeek({
  days,
  events,
  today,
}: {
  days: Date[];
  events: AgendaEvent[];
  today: Date;
}) {
  const columns = useMemo(() => {
    const indexed = indexEventsByDay(events, days);
    return days.map((day) => {
      const items = indexed.get(dateKey(day))!;
      return {
        day,
        allDay: items.filter((event) => event.dia_inteiro),
        timed: layoutDay(items, day),
      };
    });
  }, [events, days]);
  const range = useMemo(
    () => hoursForLayouts(columns.flatMap((column) => column.timed)),
    [columns],
  );
  const height = range.end - range.start + 24;
  const hours = Array.from(
    { length: (range.end - range.start) / 60 + 1 },
    (_, index) => range.start + index * 60,
  );
  return (
    <div
      className="agenda-scroll"
      role="region"
      aria-label="Calendário semanal"
      tabIndex={0}
    >
      <div className="agenda-week">
        <div className="agenda-week-heading">
          <div />
          {days.map((day) => (
            <div
              key={dateKey(day)}
              className="agenda-day-heading"
              aria-current={
                dateKey(day) === dateKey(today) ? 'date' : undefined
              }
              data-today={dateKey(day) === dateKey(today)}
            >
              <span>{weekdayLabel(day)}</span>
              <strong>
                <time dateTime={dateKey(day)}>{day.getDate()}</time>
              </strong>
            </div>
          ))}
        </div>
        <div className="agenda-week-body" style={{ height }}>
          <div className="agenda-time-axis">
            {hours.map((hour) => (
              <time key={hour} style={{ top: hour - range.start }}>
                {String(hour / 60).padStart(2, '0')}:00
              </time>
            ))}
          </div>
          {columns.map(({ day, allDay, timed }) => (
            <div
              className="agenda-day-column"
              key={dateKey(day)}
              data-today={dateKey(day) === dateKey(today)}
            >
              {hours.map((hour) => (
                <div
                  aria-hidden="true"
                  className="agenda-hour-line"
                  key={hour}
                  style={{ top: hour - range.start }}
                />
              ))}
              {allDay.length > 0 && (
                <ul
                  className="agenda-full-day-list"
                  data-shared={timed.length > 0}
                  aria-label={`Eventos de ${fullDateLabel(day)}`}
                >
                  {allDay.map((event) => (
                    <li key={event.id}>
                      <AgendaEventDetails event={event}>
                        <button
                          className="agenda-full-day-event"
                          aria-label={`${event.titulo}, dia todo`}
                          title={event.titulo}
                        >
                          <EventCardTitle event={event} />
                          {event.descricao && <span>{event.descricao}</span>}
                        </button>
                      </AgendaEventDetails>
                    </li>
                  ))}
                </ul>
              )}
              {timed.map((item) => (
                <AgendaEventDetails key={item.event.id} event={item.event}>
                  <button
                    className="agenda-event"
                    data-compact={item.height < 36}
                    data-critical={Boolean(item.event.prazo_id)}
                    style={{
                      top: item.start - range.start,
                      height: item.height,
                      left: `calc(${(allDay.length ? 50 : 0) + (item.lane / item.columns) * (allDay.length ? 50 : 100)}% + 4px)`,
                      width: `calc(${(allDay.length ? 50 : 100) / item.columns}% - 8px)`,
                    }}
                    aria-label={`${item.event.titulo}, ${eventTime(item.event)}`}
                    title={`${item.event.titulo} · ${eventTime(item.event)}`}
                  >
                    <i
                      aria-hidden="true"
                      style={{ height: Math.max(1, item.end - item.start) }}
                    />
                    <time>{eventTime(item.event)}</time>
                    <EventCardTitle event={item.event} />
                    {item.height >= 100 && item.event.descricao && (
                      <span>{item.event.descricao}</span>
                    )}
                  </button>
                </AgendaEventDetails>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

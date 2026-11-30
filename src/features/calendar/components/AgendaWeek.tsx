import { EventCardTitle } from './EventCardTitle';
import { useMemo, type CSSProperties } from 'react';
import { AgendaEventDetails } from './AgendaEventDetails';
import type { AgendaEvent } from '../calendar-api.types';
import {
  dateKey,
  eventTime,
  weekdayLabel,
  fullDateLabel,
  indexEventsByDay,
} from '../calendar-dates';
import {
  layoutDay,
  hoursForLayouts,
  weekDayWidth,
  ALL_DAY_COLUMN_WIDTH,
} from '../calendar-layout';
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
  const widths = columns.map(({ timed, allDay }) =>
    weekDayWidth(timed, allDay.length > 0),
  );
  const gridStyle = {
    '--agenda-day-tracks': widths
      .map((width) => `minmax(${width}px, 1fr)`)
      .join(' '),
    '--agenda-all-day-width': `${ALL_DAY_COLUMN_WIDTH}px`,
    minWidth: 44 + widths.reduce((sum, width) => sum + width, 0),
  } as CSSProperties;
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
      <div className="agenda-week" style={gridStyle}>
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
                          {event.responsavel_nome && (
                            <span className="agenda-event-responsible">
                              {event.responsavel_nome}
                            </span>
                          )}
                        </button>
                      </AgendaEventDetails>
                    </li>
                  ))}
                </ul>
              )}
              <div
                className="agenda-timed-events"
                data-shared={allDay.length > 0 && timed.length > 0}
              >
                {timed.map((item) => (
                  <AgendaEventDetails key={item.event.id} event={item.event}>
                    <button
                      className="agenda-event"
                      data-compact={item.height < 36}
                      data-critical={Boolean(item.event.prazo_id)}
                      style={{
                        top: item.start - range.start,
                        height: item.height,
                        left: `calc(${(item.lane / item.columns) * 100}% + 4px)`,
                        width: `calc(${100 / item.columns}% - 8px)`,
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
                      {item.height >= 60 && item.event.responsavel_nome && (
                        <span className="agenda-event-responsible">
                          {item.event.responsavel_nome}
                        </span>
                      )}
                    </button>
                  </AgendaEventDetails>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

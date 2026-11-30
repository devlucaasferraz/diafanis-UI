import { useMemo } from 'react';
import { AgendaEventDetails } from './AgendaEventDetails';
import { AgendaOverlapGroup } from './AgendaOverlapGroup';
import { AgendaAllDayRow } from './AgendaAllDayRow';
import type { AgendaEvent } from '../calendar-api.types';
import {
  dateKey,
  eventTime,
  weekdayLabel,
  indexEventsByDay,
} from '../calendar-dates';
import {
  layoutDay,
  hoursForLayouts,
  groupDayOverlaps,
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
        <AgendaAllDayRow columns={columns} today={today} />
        <div className="agenda-week-body" style={{ height }}>
          <div className="agenda-time-axis">
            {hours.map((hour) => (
              <time key={hour} style={{ top: hour - range.start }}>
                {String(hour / 60).padStart(2, '0')}:00
              </time>
            ))}
          </div>
          {columns.map(({ day, timed }) => (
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
              {groupDayOverlaps(timed).map((group) =>
                group.items.length > 1 ? (
                  <AgendaOverlapGroup
                    key={group.items[0].event.id}
                    group={group}
                    rangeStart={range.start}
                    day={day}
                  />
                ) : (
                  group.items.map((item) => (
                    <AgendaEventDetails key={item.event.id} event={item.event}>
                      <button
                        className="agenda-event"
                        data-compact={item.height < 36}
                        data-short={item.height < 60}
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
                        <strong>{item.event.titulo}</strong>
                      </button>
                    </AgendaEventDetails>
                  ))
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

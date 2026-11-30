import { AgendaEventDetails } from './AgendaEventDetails';
import type { AgendaEvent } from '../calendar-api.types';
import { dateKey, occursOn, eventTime } from '../calendar-dates';
import { layoutDay, weekHours } from '../calendar-layout';
export function AgendaWeek({
  days,
  events,
  today,
}: {
  days: Date[];
  events: AgendaEvent[];
  today: Date;
}) {
  const range = weekHours(events, days);
  const hours = Array.from(
    { length: (range.end - range.start) / 60 + 1 },
    (_, index) => range.start + index * 60,
  );
  const hasAllDay = events.some(
    (event) => event.dia_inteiro && days.some((day) => occursOn(event, day)),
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
              <span>
                {new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(
                  day,
                )}
              </span>
              <strong>{day.getDate()}</strong>
            </div>
          ))}
        </div>
        {hasAllDay && (
          <div className="agenda-all-day">
            <span>Dia inteiro</span>
            {days.map((day) => (
              <div key={dateKey(day)}>
                {events
                  .filter((event) => event.dia_inteiro && occursOn(event, day))
                  .map((event) => (
                    <AgendaEventDetails key={event.id} event={event}>
                      <button className="agenda-month-event">
                        {event.titulo}
                      </button>
                    </AgendaEventDetails>
                  ))}
              </div>
            ))}
          </div>
        )}
        <div
          className="agenda-week-body"
          style={{ height: range.end - range.start + 24 }}
        >
          <div className="agenda-time-axis">
            {hours.map((hour) => (
              <time key={hour} style={{ top: hour - range.start }}>
                {String(hour / 60).padStart(2, '0')}:00
              </time>
            ))}
          </div>
          {days.map((day) => (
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
              {layoutDay(events, day).map((item) => (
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
                    <strong>{item.event.titulo}</strong>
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

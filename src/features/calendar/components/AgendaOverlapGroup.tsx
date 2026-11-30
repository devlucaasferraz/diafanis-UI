import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/ui/popover';
import type { EventOverlapGroup } from '../calendar-layout';
import { eventTime, longDate } from '../calendar-dates';
import { AgendaEventDetails } from './AgendaEventDetails';

/** Conflicts share a full-width summary instead of squeezing individual cards. */
export function AgendaOverlapGroup({
  group,
  rangeStart,
  day,
}: {
  group: EventOverlapGroup;
  rangeStart: number;
  day: Date;
}) {
  const [open, setOpen] = useState(false);
  const visibleCount = Math.max(
    0,
    Math.min(group.items.length, Math.floor((group.height - 30) / 17)),
  );
  const hiddenCount = group.items.length - visibleCount;
  const first = group.items[0].event;
  const latestEnd = group.items.reduce(
    (latest, { event }) =>
      +new Date(event.data_fim) > +new Date(latest) ? event.data_fim : latest,
    first.data_fim,
  );
  const timeLabel = eventTime({ ...first, data_fim: latestEnd });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="agenda-event agenda-overlap-group"
          data-compact={group.height < 36}
          style={{
            top: group.start - rangeStart,
            height: group.height,
            left: 4,
            width: 'calc(100% - 8px)',
          }}
          aria-label={`${group.items.length} eventos simultâneos: ${group.items.map(({ event }) => event.titulo).join('; ')}`}
        >
          <i aria-hidden="true" style={{ height: group.height }} />
          {visibleCount > 0 && <time>{timeLabel}</time>}
          {group.items.slice(0, visibleCount).map(({ event }) => (
            <span className="agenda-overlap-title" key={event.id}>
              {event.titulo}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="agenda-overlap-count">
              {visibleCount
                ? `+${hiddenCount} ${hiddenCount === 1 ? 'evento' : 'eventos'}`
                : `${group.items.length} eventos`}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="prisma-theme agenda-overlap-popover"
        align="start"
        side="right"
        collisionPadding={16}
        aria-label="Eventos simultâneos"
      >
        <p className="agenda-overlap-date">{longDate(day)}</p>
        <ul className="agenda-overlap-list">
          {group.items.map(({ event }) => (
            <li key={event.id}>
              <AgendaEventDetails event={event}>
                <button className="agenda-overlap-option">
                  <time>{eventTime(event)}</time>
                  <strong>{event.titulo}</strong>
                </button>
              </AgendaEventDetails>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

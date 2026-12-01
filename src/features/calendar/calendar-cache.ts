import type { AgendaEvent } from './calendar-api.types';
import { addDays, startOfDay } from './calendar-dates';
export function eventsForRange(events: AgendaEvent[], start: Date, end: Date) {
  const from = +startOfDay(start),
    until = +addDays(startOfDay(end), 1);
  return events.filter((event) => {
    const begins = +new Date(event.data_inicio);
    return (
      begins < until && Math.max(+new Date(event.data_fim), begins + 1) > from
    );
  });
}
interface Entry {
  start: number;
  end: number;
  events: AgendaEvent[];
  expires: number;
}
/** Per-mounted-calendar memory only. The hook recreates this cache on account/role change. */
export class CalendarRangeCache {
  private entries: Entry[] = [];
  constructor(
    private ttl = 30_000,
    private limit = 8,
  ) {}
  get(start: Date, end: Date, now = Date.now()): AgendaEvent[] | undefined {
    this.entries = this.entries.filter((entry) => entry.expires > now);
    const index = this.entries.findIndex(
      (entry) => entry.start <= +start && entry.end >= +end,
    );
    if (index === -1) return undefined;
    const [entry] = this.entries.splice(index, 1);
    this.entries.push(entry);
    return eventsForRange(entry.events, start, end);
  }
  set(start: Date, end: Date, events: AgendaEvent[], now = Date.now()) {
    this.entries = this.entries.filter(
      (entry) => entry.start !== +start || entry.end !== +end,
    );
    this.entries.push({
      start: +start,
      end: +end,
      events,
      expires: now + this.ttl,
    });
    while (this.entries.length > this.limit) this.entries.shift();
  }
  clear() {
    this.entries = [];
  }
}

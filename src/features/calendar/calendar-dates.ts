import type { AgendaEvent, CalendarView } from './calendar-api.types';
const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});
const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
});
const monthFormatter = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
});
const weekdayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const fullDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'full',
});
export const weekdayLabel = (date: Date) => weekdayFormatter.format(date);
export const fullDateLabel = (date: Date) => fullDateFormatter.format(date);
export const isSameMonth = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth();

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
export function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
export function startOfWeek(date: Date) {
  return addDays(startOfDay(date), -((date.getDay() + 6) % 7));
}
export function visibleDays(date: Date, view: CalendarView) {
  const start =
    view === 'week'
      ? startOfWeek(date)
      : startOfWeek(new Date(date.getFullYear(), date.getMonth(), 1));
  return Array.from({ length: view === 'week' ? 7 : 42 }, (_, index) =>
    addDays(start, index),
  );
}
export function shiftPeriod(date: Date, view: CalendarView, direction: number) {
  if (view === 'week') return addDays(date, direction * 7);
  return new Date(date.getFullYear(), date.getMonth() + direction, 1);
}
export function occursOn(event: AgendaEvent, day: Date) {
  const start = new Date(event.data_inicio).getTime(),
    end = new Date(event.data_fim).getTime();
  return (
    start < addDays(startOfDay(day), 1).getTime() &&
    Math.max(end, start + 1) > startOfDay(day).getTime()
  );
}
export const timeLabel = (date: Date) => timeFormatter.format(date);
export const longDate = (date: Date) => dayFormatter.format(date);
export function eventTime(event: AgendaEvent) {
  return event.dia_inteiro
    ? 'Dia inteiro'
    : `${timeLabel(new Date(event.data_inicio))} – ${timeLabel(new Date(event.data_fim))}`;
}
export function minutesOnDay(date: Date, day: Date) {
  if (date < startOfDay(day)) return 0;
  if (date >= addDays(startOfDay(day), 1)) return 1440;
  return date.getHours() * 60 + date.getMinutes();
}

export function monthLabel(date: Date) {
  const label = monthFormatter.format(date);
  return label.charAt(0).toLocaleUpperCase('pt-BR') + label.slice(1);
}

/** Parse event timestamps once, then bucket by the visible civil-day boundaries. */
export function indexEventsByDay(
  events: AgendaEvent[],
  days: Date[],
): Map<string, AgendaEvent[]> {
  const ranges = days.map((day) => ({
    key: dateKey(day),
    start: +startOfDay(day),
    end: +addDays(startOfDay(day), 1),
  }));
  const result = new Map(ranges.map((day) => [day.key, [] as AgendaEvent[]]));
  for (const event of events) {
    const start = +new Date(event.data_inicio),
      end = Math.max(+new Date(event.data_fim), start + 1);
    for (const day of ranges)
      if (start < day.end && end > day.start) result.get(day.key)!.push(event);
  }
  return result;
}

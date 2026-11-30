import type { AgendaEvent } from './calendar-api.types';
import { dateKey } from './calendar-dates';
export function eventFormValues(
  date: Date,
  event?: Pick<AgendaEvent, 'data_inicio' | 'data_fim' | 'dia_inteiro'>,
) {
  const start = event ? new Date(event.data_inicio) : date;
  const end = event ? new Date(event.data_fim) : date;
  const exclusiveMidnight = Boolean(
    event?.dia_inteiro &&
      end > start &&
      end.getHours() === 0 &&
      end.getMinutes() === 0 &&
      end.getSeconds() === 0,
  );
  return {
    startDate: dateKey(start),
    endDate: dateKey(exclusiveMidnight ? new Date(+end - 1) : end),
    startTime: event ? start.toTimeString().slice(0, 5) : '09:00',
    endTime: event ? end.toTimeString().slice(0, 5) : '10:00',
  };
}

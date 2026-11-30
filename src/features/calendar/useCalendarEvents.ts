import * as React from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchCalendarEvents, createCalendarEvent } from './api';
import type { AgendaEvent, EventInput } from './calendar-api.types';
export function useCalendarEvents(start: Date, end: Date) {
  const { user } = useAuth();
  const [events, setEvents] = React.useState<AgendaEvent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [revision, setRevision] = React.useState(0);
  const startTime = start.getTime(),
    endTime = end.getTime();
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setEvents([]);
    fetchCalendarEvents(
      new Date(startTime),
      new Date(endTime),
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setEvents(data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Não foi possível carregar o calendário.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [startTime, endTime, user?.id, revision]);
  async function create(input: EventInput) {
    await createCalendarEvent(input);
    setRevision((value) => value + 1);
  }
  return {
    events,
    loading,
    error,
    create,
    retry: () => setRevision((value) => value + 1),
  };
}

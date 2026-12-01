import * as React from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  fetchCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from './api';
import type { AgendaEvent, EventInput } from './calendar-api.types';
import { CalendarRangeCache, eventsForRange } from './calendar-cache';
interface Snapshot {
  key: string;
  events: AgendaEvent[];
  loading: boolean;
  error: string;
}
const emptyEvents: AgendaEvent[] = [];
export function useCalendarEvents(start: Date, end: Date) {
  const { user } = useAuth();
  const owner = `${user?.id ?? ''}:${user?.escritorio_id ?? ''}:${user?.role ?? ''}`;
  const cache = React.useMemo(() => new CalendarRangeCache(), [owner]);
  const startTime = +start,
    endTime = +end,
    key = `${owner}:${startTime}:${endTime}`;
  const [result, setResult] = React.useState<Snapshot>({
    key: '',
    events: emptyEvents,
    loading: true,
    error: '',
  });
  const [revision, setRevision] = React.useState(0);
  const request = React.useRef<AbortController>();
  const cached = React.useMemo(
    () => cache.get(start, end),
    [cache, startTime, endTime, revision],
  );
  // Never show a previous range/account while the effect for the new key starts.
  const current: Snapshot =
    result.key === key
      ? result
      : {
          key,
          events: cached ?? emptyEvents,
          loading: cached === undefined,
          error: '',
        };
  const latest = React.useRef({ owner, key, start, end, current });
  latest.current = { owner, key, start, end, current };
  React.useEffect(() => {
    const existing = cache.get(new Date(startTime), new Date(endTime));
    if (existing !== undefined) {
      setResult({ key, events: existing, loading: false, error: '' });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setResult({ key, events: emptyEvents, loading: true, error: '' });
    fetchCalendarEvents(
      new Date(startTime),
      new Date(endTime),
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        const events = eventsForRange(
          data,
          new Date(startTime),
          new Date(endTime),
        );
        cache.set(new Date(startTime), new Date(endTime), events);
        setResult({ key, events, loading: false, error: '' });
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setResult({
            key,
            events: emptyEvents,
            loading: false,
            error:
              reason instanceof Error
                ? reason.message
                : 'Não foi possível carregar o calendário.',
          });
      });
    return () => {
      controller.abort();
      if (request.current === controller) request.current = undefined;
    };
  }, [cache, key, startTime, endTime, revision]);
  function applyMutation(changed?: AgendaEvent, removedId?: string) {
    const visible = latest.current;
    if (visible.owner !== owner) return;
    cache.clear();
    request.current?.abort();
    if (!visible.current.loading && !visible.current.error) {
      const events = eventsForRange(
        [
          ...visible.current.events.filter(
            (event) => event.id !== (changed?.id ?? removedId),
          ),
          ...(changed ? [changed] : []),
        ],
        visible.start,
        visible.end,
      );
      cache.set(visible.start, visible.end, events);
      setResult({ key: visible.key, events, loading: false, error: '' });
    }
    setRevision((value) => value + 1);
  }
  async function create(input: EventInput) {
    applyMutation(await createCalendarEvent(input));
  }
  async function update(id: string, input: EventInput) {
    applyMutation(await updateCalendarEvent(id, input));
  }
  async function remove(id: string) {
    await deleteCalendarEvent(id);
    applyMutation(undefined, id);
  }
  return {
    ...current,
    create,
    update,
    remove,
    retry: () => {
      cache.clear();
      setRevision((value) => value + 1);
    },
  };
}

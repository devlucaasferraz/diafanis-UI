import './calendar.css';
import * as React from 'react';
import { Button } from '@/features/ui/button';
import type { CalendarView } from './calendar-api.types';
import { visibleDays, shiftPeriod } from './calendar-dates';
import { useCalendarEvents } from './useCalendarEvents';
import { AgendaToolbar } from './components/AgendaToolbar';
import { AgendaWeek } from './components/AgendaWeek';
import { AgendaMonth } from './components/AgendaMonth';
import { AgendaEventForm } from './components/AgendaEventForm';
import { CalendarTransition } from './components/CalendarTransition';
import { CalendarActionsProvider } from './CalendarActionsContext';
export function CalendarContainer() {
  const [date, setDate] = React.useState(() => new Date());
  const [view, setView] = React.useState<CalendarView>('week');
  const [direction, setDirection] = React.useState(0);
  const [newEventDate, setNewEventDate] = React.useState<Date | null>(null);
  const changeView = (nextView: CalendarView) => {
    setDirection(0);
    const today = new Date();
    if (
      view === 'month' &&
      nextView === 'week' &&
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth()
    ) {
      setDate(today);
    }
    setView(nextView);
  };
  const days = React.useMemo(() => visibleDays(date, view), [date, view]);
  const { events, loading, error, create, update, remove, retry } =
    useCalendarEvents(days[0], days[days.length - 1]);
  return (
    <section
      className="feature-page agenda-page"
      aria-label="Calendário"
      aria-busy={loading}
    >
      <AgendaToolbar
        date={date}
        view={view}
        loading={loading}
        onView={changeView}
        onShift={(nextDirection) => {
          setDirection(nextDirection);
          setDate((previous) => shiftPeriod(previous, view, nextDirection));
        }}
        onCreate={() => setNewEventDate(date)}
      />
      {error ? (
        <div className="agenda-state" role="alert">
          <p>{error}</p>
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!loading && events.length === 0 && (
            <p role="status" className="sr-only">
              Nenhum evento neste período.
            </p>
          )}
          <CalendarActionsProvider actions={{ update, remove }}>
            <CalendarTransition
              periodKey={`${view}:${+days[0]}`}
              direction={direction}
            >
              {view === 'week' ? (
                <AgendaWeek days={days} events={events} today={new Date()} />
              ) : (
                <AgendaMonth
                  days={days}
                  events={events}
                  date={date}
                  today={new Date()}
                  onCreate={setNewEventDate}
                />
              )}
            </CalendarTransition>
          </CalendarActionsProvider>
        </>
      )}
      {newEventDate && (
        <AgendaEventForm
          date={newEventDate}
          onClose={() => setNewEventDate(null)}
          onSave={create}
        />
      )}
    </section>
  );
}

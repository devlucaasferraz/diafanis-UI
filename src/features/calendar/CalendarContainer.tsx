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
export function CalendarContainer() {
  const [date, setDate] = React.useState(() => new Date());
  const [view, setView] = React.useState<CalendarView>('week');
  const [newEventDate, setNewEventDate] = React.useState<Date | null>(null);
  const changeView = (nextView: CalendarView) => {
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
  const days = visibleDays(date, view);
  const { events, loading, error, create, retry } = useCalendarEvents(
    days[0],
    days[days.length - 1],
  );
  return (
    <section className="agenda-page" aria-label="Calendário">
      <AgendaToolbar
        date={date}
        view={view}
        onView={changeView}
        onShift={(direction) =>
          setDate((previous) => shiftPeriod(previous, view, direction))
        }
        onCreate={() => setNewEventDate(date)}
      />
      {loading ? (
        <div className="agenda-state" role="status">
          Carregando calendário…
        </div>
      ) : error ? (
        <div className="agenda-state" role="alert">
          <p>{error}</p>
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {events.length === 0 && (
            <p role="status" className="sr-only">
              Nenhum evento neste período.
            </p>
          )}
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

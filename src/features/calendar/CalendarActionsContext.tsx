import { createContext, useContext, type ReactNode } from 'react';
import type { EventInput } from './calendar-api.types';
export interface CalendarActions {
  update: (id: string, input: EventInput) => Promise<void>;
  remove: (id: string) => Promise<void>;
}
const Context = createContext<CalendarActions | null>(null);
export function CalendarActionsProvider({
  actions,
  children,
}: {
  actions: CalendarActions;
  children: ReactNode;
}) {
  return <Context.Provider value={actions}>{children}</Context.Provider>;
}
export function useCalendarActions() {
  return useContext(Context);
}

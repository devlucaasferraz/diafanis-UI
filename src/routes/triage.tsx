import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { TriageContainer } from '@/features/triage/TriageContainer';
import type { TriageViewTab } from '@/features/triage/types';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/triage',
  validateSearch: (
    search: Record<string, unknown>
  ): { tab?: TriageViewTab; clientId?: string } => ({
    tab:
      search.tab === 'clients' || search.tab === 'triage'
        ? search.tab
        : undefined,
    clientId:
      typeof search.clientId === 'string' && search.clientId.trim()
        ? search.clientId
        : undefined,
  }),
  component: TriageRoute,
});

function TriageRoute() {
  const { tab, clientId } = Route.useSearch();
  return (
    <TriageContainer
      key={`${tab ?? 'triage'}-${clientId ?? ''}`}
      initialTab={tab}
      initialClientId={clientId}
    />
  );
}

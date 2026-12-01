import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { TriageContainer } from '@/features/triage/TriageContainer';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/triage',
  validateSearch: (
    search: Record<string, unknown>
  ): { clientId?: string; caseId?: string } => ({
    clientId:
      typeof search.clientId === 'string' && search.clientId.trim()
        ? search.clientId
        : undefined,
    caseId:
      typeof search.caseId === 'string' && search.caseId.trim()
        ? search.caseId
        : undefined,
  }),
  component: TriageRoute,
});

function TriageRoute() {
  const { clientId, caseId } = Route.useSearch();
  return (
    <TriageContainer
      key={`${clientId ?? ''}-${caseId ?? ''}`}
      initialClientId={clientId}
      initialCaseId={caseId}
    />
  );
}

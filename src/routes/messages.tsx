import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { RelationshipPage } from '@/features/messages/RelationshipPage';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/messages',
  validateSearch: (search: Record<string, unknown>): { clientId?: string } => ({
    clientId: typeof search.clientId === 'string' ? search.clientId : undefined,
  }),
  component: RelationshipRoute,
});

function RelationshipRoute() {
  const { clientId } = Route.useSearch();
  return <RelationshipPage key={clientId ?? 'directory'} initialClientId={clientId} />;
}

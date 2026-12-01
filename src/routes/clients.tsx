import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { ClientsPage } from '@/features/clients/ClientsPage';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/clients',
  component: ClientsPage,
});

import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { PlansPlaceholderPage } from '@/features/plans/PlansPlaceholderPage';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/planos',
  component: PlansPlaceholderPage,
});

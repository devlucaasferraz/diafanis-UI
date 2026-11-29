import { createRoute } from '@tanstack/react-router';
import { Route as rootRoute } from './__root';
import { TeamPage } from '@/features/team/TeamPage';

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/equipe',
  component: TeamPage,
});

import * as React from 'react';
import { createRootRoute, Navigate, Outlet, useRouterState } from '@tanstack/react-router';
import { useAuth } from '@/features/auth/AuthContext';
import { FeatureInProgress } from '@/features/ui/feature-in-progress';
import { AppSidebar } from '@/layout/AppSidebar';
import { AppHeader } from '@/layout/AppHeader';
import { MobileNavDrawer } from '@/layout/MobileNavDrawer';
import { SidebarProvider, useSidebar } from '@/layout/SidebarContext';
import { cn } from '@/shared/cn';

const PUBLIC_PATHS = new Set([
  '/',
  '/sobre-nos',
  '/login',
  '/cadastro',
  '/esqueci-senha',
  '/redefinir-senha',
]);

export const Route = createRootRoute({
  component: RootComponent,
  notFoundComponent: () => <FeatureInProgress />,
});

function RootContent() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const { isCollapsed } = useSidebar();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppSidebar />
      <MobileNavDrawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />
      <AppHeader onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />

      <main
        className={cn(
          'pt-16 min-h-screen transition-all duration-300 ease-in-out',
          isCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        )}
      >
        <Outlet />
      </main>
    </div>
  );
}

function SessionLoadingScreen() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-black text-sm text-[#a0a4ab]"
      role="status"
      aria-live="polite"
    >
      Validando acesso...
    </div>
  );
}

function RootComponent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const {
    isAuthenticated,
    isLoading,
    isAdmin,
    isTrialExpired,
    canAccessFinancial,
    canManageTeam,
  } = useAuth();

  if (PUBLIC_PATHS.has(pathname)) {
    return <Outlet />;
  }

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (pathname === '/planos') {
    return <Outlet />;
  }

  if (!isAdmin && isTrialExpired) {
    return <Navigate to="/planos" replace />;
  }

  if (pathname.startsWith('/financial') && !canAccessFinancial) {
    return <Navigate to="/dashboard" replace />;
  }

  if (pathname.startsWith('/equipe') && !canManageTeam) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <SidebarProvider>
      <RootContent />
    </SidebarProvider>
  );
}

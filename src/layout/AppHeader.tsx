import { IoMenuOutline, IoTabletLandscapeOutline } from 'react-icons/io5';
import { useRouterState } from '@tanstack/react-router';
import { Button } from '@/features/ui/button';
import { useSidebar, sidebarModeLabels } from './SidebarContext';
import { getPageTitle } from './navigation';
import { AccountMenu } from './AccountMenu';
import { NotificationMenu } from './NotificationMenu';
export function AppHeader({
  onOpenMobileMenu,
}: {
  onOpenMobileMenu?: () => void;
}) {
  const { mode, cycleMode } = useSidebar();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const next =
    mode === 'fixed' ? 'compact' : mode === 'compact' ? 'autohide' : 'fixed';
  return (
    <header className="prisma-header">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          data-sidebar-toggle
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex"
          onClick={cycleMode}
          aria-label={`Barra lateral: ${sidebarModeLabels[mode]}. Alterar para ${sidebarModeLabels[next]}`}
          title={`Barra lateral: ${sidebarModeLabels[mode]} → ${sidebarModeLabels[next]}`}
        >
          <span className="prisma-sidebar-toggle-icon" aria-hidden="true">
            <IoTabletLandscapeOutline size={22} />
          </span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu"
        >
          <IoMenuOutline size={21} />
        </Button>
        <nav className="prisma-breadcrumb" aria-label="Localização">
          <span>Diafanís</span>
          <span>/</span>
          <span>{getPageTitle(path)}</span>
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <NotificationMenu />
        <AccountMenu />
      </div>
    </header>
  );
}

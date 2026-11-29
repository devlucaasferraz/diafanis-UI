import * as React from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  LayoutDashboard,
  Calendar,
  Timer,
  FolderClosed,
  MessageSquare,
  Wallet,
  Users,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { USER_ROLE_LABELS } from '@/features/auth/types';
import { BrandLogo } from '@/features/ui/brand-logo';
import { Avatar, AvatarFallback } from '@/features/ui/avatar';
import { useSidebar } from './SidebarContext';
import { cn } from '@/shared/cn';

interface NavItem {
  label: string;
  to: string;
  icon: React.ElementType;
  badge?: string | number;
  requiresFinancial?: boolean;
  requiresTeam?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Calendário', to: '/calendar', icon: Calendar, badge: 2 },
  { label: 'Motor de Prazos', to: '/deadlines', icon: Timer },
  { label: 'Central de Documentos', to: '/triage', icon: FolderClosed },
  { label: 'Notificações & Mensagens', to: '/messages', icon: MessageSquare },
  { label: 'Gestão Financeira', to: '/financial', icon: Wallet, requiresFinancial: true },
  { label: 'Equipe', to: '/equipe', icon: Users, requiresTeam: true },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AppSidebar: React.FC = () => {
  const routerState = useRouterState();
  const navigate = useNavigate();
  const currentPath = routerState.location.pathname;
  const { isCollapsed, toggleCollapsed } = useSidebar();
  const {
    user,
    escritorio,
    isAdmin,
    canAccessFinancial,
    canManageTeam,
    trialDaysRemaining,
    logout,
  } = useAuth();

  const visibleNavItems = navItems.filter((item) => {
    if (item.requiresFinancial && !canAccessFinancial) return false;
    if (item.requiresTeam && !canManageTeam) return false;
    return true;
  });

  const displayName = user?.nome || 'Conta Diafanís';
  const initials = getInitials(displayName);
  const roleLabel = user ? USER_ROLE_LABELS[user.role] : 'Conta';
  const roleSubtitle = isAdmin
    ? roleLabel
    : trialDaysRemaining !== null
      ? `${roleLabel} · ${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'dia restante' : 'dias restantes'}`
      : roleLabel;

  const handleLogout = async () => {
    await logout();
    void navigate({ to: '/login' });
  };

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 hidden h-full flex-col justify-between border-r border-border/40 bg-card/80 backdrop-blur-xl z-30 lg:flex transition-all duration-300 ease-in-out',
        isCollapsed ? 'w-20' : 'w-72'
      )}
    >
      {/* Top Header & Brand */}
      <div className="flex flex-col">
        <div
          className={cn(
            'flex h-16 items-center border-b border-border/30 transition-all',
            isCollapsed ? 'justify-center px-0' : 'justify-between px-6'
          )}
        >
          {isCollapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expandir barra lateral"
              aria-label="Expandir barra lateral"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
            >
              <PanelLeftOpen className="h-5 w-5" />
            </button>
          ) : (
            <>
              <Link to="/" title="Diafanís – Início" className="flex items-center">
                <BrandLogo size="md" />
              </Link>
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Recolher barra lateral"
                aria-label="Recolher barra lateral"
                className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className={cn('flex flex-col gap-1 py-6 transition-all', isCollapsed ? 'px-2' : 'px-4')}
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              currentPath === item.to ||
              (item.to === '/calendar' && currentPath.startsWith('/calendar')) ||
              (item.to === '/deadlines' && currentPath.startsWith('/deadlines')) ||
              (item.to === '/equipe' && currentPath.startsWith('/equipe'));

            return (
              <Link
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  'flex items-center rounded-xl text-xs font-semibold transition-all relative',
                  isCollapsed ? 'justify-center p-3' : 'justify-between px-3.5 py-2.5',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span>{item.label}</span>}
                </div>

                {item.badge !== undefined &&
                  (isCollapsed ? (
                    <span
                      title={`${item.badge} notificações`}
                      className={cn(
                        'absolute top-2 right-2 h-2 w-2 rounded-full',
                        isActive ? 'bg-primary-foreground' : 'bg-primary'
                      )}
                    />
                  ) : (
                    <span
                      className={cn(
                        'inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
                        isActive
                          ? 'bg-primary-foreground text-primary'
                          : 'bg-primary/10 text-primary'
                      )}
                    >
                      {item.badge}
                    </span>
                  ))}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer: Authenticated User, Office & Logout */}
      <div
        className={cn(
          'border-t border-border/30 bg-muted/20 transition-all',
          isCollapsed ? 'p-2' : 'p-4'
        )}
      >
        <div
          className={cn(
            'flex w-full items-center rounded-xl',
            isCollapsed ? 'flex-col gap-2 p-1' : 'justify-between gap-2 p-2'
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Avatar className="h-9 w-9 shrink-0">
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="truncate text-xs font-semibold text-foreground">
                  {displayName}
                </span>
                {escritorio?.nome && (
                  <span className="truncate text-[11px] text-muted-foreground">
                    {escritorio.nome}
                  </span>
                )}
                {!isAdmin ? (
                  <Link
                    to="/planos"
                    className="truncate text-[11px] text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                  >
                    {roleSubtitle}
                  </Link>
                ) : (
                  <span className="truncate text-[11px] text-muted-foreground">{roleSubtitle}</span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sair da conta"
            aria-label="Sair da conta"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

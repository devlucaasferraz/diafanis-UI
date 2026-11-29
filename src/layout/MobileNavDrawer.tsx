import * as React from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  LayoutDashboard,
  Calendar,
  Timer,
  FolderClosed,
  MessageSquare,
  Wallet,
  LogOut,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/features/ui/sheet';
import { BrandLogo } from '@/features/ui/brand-logo';
import { cn } from '@/shared/cn';

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const navItems = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Calendário', to: '/calendar', icon: Calendar, badge: 2 },
  { label: 'Motor de Prazos', to: '/deadlines', icon: Timer },
  { label: 'Central de Documentos', to: '/triage', icon: FolderClosed },
  { label: 'Notificações & Mensagens', to: '/messages', icon: MessageSquare },
  { label: 'Gestão Financeira', to: '/financial', icon: Wallet },
];

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({ isOpen, onClose }) => {
  const routerState = useRouterState();
  const navigate = useNavigate();
  const currentPath = routerState.location.pathname;
  const { user, isAdmin, trialDaysRemaining, logout } = useAuth();

  const handleLogout = async () => {
    onClose();
    await logout();
    void navigate({ to: '/login' });
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="left" className="w-72 p-0 flex flex-col justify-between">
        <div>
          <SheetHeader className="border-b border-border/30 p-6">
            <SheetTitle className="text-left">
              <BrandLogo size="md" />
            </SheetTitle>
          </SheetHeader>

          <nav className="flex flex-col gap-1 p-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                currentPath === item.to ||
                (item.to === '/calendar' && currentPath.startsWith('/calendar')) ||
                (item.to === '/deadlines' && currentPath.startsWith('/deadlines'));

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={cn(
                    'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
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
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border/30 p-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-foreground">
              {user?.nome || 'Conta Diafanís'}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {isAdmin
                ? 'Administrador'
                : trialDaysRemaining !== null
                  ? `Trial · ${trialDaysRemaining} dias restantes`
                  : 'Cliente'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Sair da conta"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

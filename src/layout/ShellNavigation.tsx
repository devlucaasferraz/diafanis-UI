import { Link, useRouterState } from '@tanstack/react-router';
import { IoBusinessOutline } from 'react-icons/io5';
import { useAuth } from '@/features/auth/AuthContext';
import { BrandMark } from '@/features/ui/brand-mark';
import { getNavigation } from './navigation';
export function ShellNavigation({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const auth = useAuth();
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <>
      <Link
        to="/dashboard"
        className="prisma-brand"
        aria-label="Diafanís — Visão geral"
        onClick={onNavigate}
      >
        <BrandMark width={26} height={26} />
        {!compact && <span>diafanís</span>}
      </Link>
      <div
        className="prisma-office"
        title={auth.escritorio?.nome || 'Organização'}
      >
        <IoBusinessOutline aria-hidden="true" />
        {!compact && <span>{auth.escritorio?.nome || 'Organização'}</span>}
      </div>
      <nav aria-label="Navegação principal" className="prisma-navigation">
        {getNavigation(auth).map(({ icon: Icon, label, to }) => (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            aria-label={label}
            aria-current={path.startsWith(to) ? 'page' : undefined}
            title={compact ? label : undefined}
          >
            <Icon aria-hidden="true" />
            {!compact && <span>{label}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}

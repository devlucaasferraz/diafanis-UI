import { Link, useRouterState } from '@tanstack/react-router';
import { IoBusinessOutline } from 'react-icons/io5';
import { useAuth } from '@/features/auth/AuthContext';
import { BrandMark } from '@/features/ui/brand-mark';
import { getNavigation, getOrganizationName } from './navigation';
export function ShellNavigation({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const auth = useAuth();
  const organizationName = getOrganizationName(auth);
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
      <div className="prisma-office" title={organizationName}>
        <IoBusinessOutline aria-hidden="true" />
        {!compact && <span>{organizationName}</span>}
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

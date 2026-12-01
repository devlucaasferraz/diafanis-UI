import { PageHeader } from '@/features/ui/page-header';
import { IoGridOutline, IoPeopleOutline, IoIdCardOutline, IoChatbubblesOutline } from 'react-icons/io5';
import { createRoute, Link } from '@tanstack/react-router';
import { Calendar, Wallet } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { Route as rootRoute } from './__root';

const allModules = [
  {
    name: 'Calendário',
    description: 'Consulte compromissos e audiências.',
    to: '/calendar' as const,
    icon: Calendar,
    requiresFinancial: false,
    requiresTeam: false,
  },
  {
    name: 'Financeiro',
    description: 'Acompanhe honorários e pagamentos.',
    to: '/financial' as const,
    icon: Wallet,
    requiresFinancial: true,
    requiresTeam: false,
  },
  {
    name: 'Clientes',
    description: 'Consulte e mantenha os cadastros do escritório.',
    to: '/clients' as const,
    icon: IoPeopleOutline,
    requiresFinancial: false,
    requiresTeam: false,
  },
  {
    name: 'Relacionamento',
    description: 'Prepare mensagens e continue o atendimento pelo WhatsApp.',
    to: '/messages' as const,
    icon: IoChatbubblesOutline,
    requiresFinancial: false,
    requiresTeam: false,
  },
  {
    name: 'Equipe',
    description: 'Gerencie advogados, assistentes e perfis de acesso.',
    to: '/equipe' as const,
    icon: IoIdCardOutline,
    requiresFinancial: false,
    requiresTeam: true,
  },
];

function Dashboard() {
  const { canAccessFinancial, canManageTeam } = useAuth();
  const visibleModules = allModules.filter((item) => {
    if (item.requiresFinancial && !canAccessFinancial) return false;
    if (item.requiresTeam && !canManageTeam) return false;
    return true;
  });

  return (
    <div className="feature-page">
      <PageHeader title="Visão geral" icon={IoGridOutline} />
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {visibleModules.map(({ name, description, to, icon: Icon }) => (
          <Link
            key={name}
            to={to}
            className="rounded-xl border border-border bg-card p-7 transition-colors hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Icon className="mb-7 h-6 w-6 text-primary" />
            <h2 className="text-lg font-medium">{name}</h2>
            <p className="mt-3 text-sm text-muted-foreground">{description}</p>
          </Link>
        ))}
      </div>
      <Link className="mt-8 inline-block text-sm underline underline-offset-4" to="/">
        Voltar ao site
      </Link>
    </div>
  );
}

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: Dashboard,
});

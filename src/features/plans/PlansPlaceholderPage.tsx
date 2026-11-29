import { Link, useNavigate } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { BrandButton } from '@/features/ui/brand-button';
import { BrandMark } from '@/features/ui/brand-mark';
import './plans.css';

const PLAN_SLOTS = [
  {
    tier: 'Plano 01',
    name: 'Essencial',
    summary:
      'Para advocacia autônoma que precisa de prazos, agenda e controle financeiro sem ruído.',
    highlights: [
      'Ambiente isolado com proteção de dados (RLS)',
      'Motor de prazos e calendário integrado',
      'Gestão de clientes e honorários',
    ],
    featured: false,
  },
  {
    tier: 'Plano 02',
    name: 'Escritório',
    summary:
      'Para bancas em crescimento com triagem documental, modelos de mensagem e operação em equipe.',
    highlights: [
      'Tudo do plano Essencial',
      'Colaboradores com perfis de acesso (Gestor, Advogado, Assistente)',
      'Central de documentos, triagem e notificações internas',
    ],
    featured: true,
  },
  {
    tier: 'Plano 03',
    name: 'Corporativo',
    summary:
      'Para operações jurídicas com volume ampliado, governança dedicada e acompanhamento prioritário.',
    highlights: [
      'Tudo do plano Escritório',
      'Limite ampliado de colaboradores e suporte prioritário',
      'Configurações sob medida para múltiplas comarcas',
    ],
    featured: false,
  },
] as const;

export function PlansPlaceholderPage() {
  const { user, escritorio, canManagePlans, isTrialExpired, trialDaysRemaining, logout } =
    useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    void navigate({ to: '/login' });
  };

  const expiredHeading = canManagePlans
    ? 'Escolha um plano para retomar seu ambiente.'
    : 'O período de teste do seu escritório foi encerrado.';

  const expiredDescription = canManagePlans
    ? 'Os dados do seu escritório continuam preservados e isolados com segurança. A página completa de planos e contratação está sendo finalizada; selecione futuramente um dos três planos abaixo ou fale com a equipe Diafanís para liberar o acesso.'
    : 'Os dados do escritório continuam preservados e isolados com segurança. Solicite ao gestor responsável pela conta que contrate um dos planos abaixo ou fale com a equipe Diafanís para reativar o acesso da equipe.';

  return (
    <div className="plans-page">
      <header className="plans-header">
        <Link to="/" className="plans-brand">
          <BrandMark className="plans-brand-mark" />
          <span>Diafanís</span>
        </Link>

        <div className="plans-header-actions">
          {user && (
            <span className="plans-account-label">
              {escritorio?.nome ? `${escritorio.nome} · ${user.email}` : user.email}
            </span>
          )}
          <button type="button" className="plans-signout" onClick={() => void handleLogout()}>
            <LogOut size={15} aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <main className="plans-main">
        <section className="plans-intro">
          <p className="plans-eyebrow">
            {isTrialExpired
              ? 'Período de teste de 30 dias encerrado'
              : trialDaysRemaining !== null
                ? `Teste ativo · ${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'dia restante' : 'dias restantes'}`
                : 'Planos Diafanís'}
          </p>
          <h1>
            {isTrialExpired
              ? expiredHeading
              : 'Três planos principais para acompanhar seu escritório.'}
          </h1>
          <p>
            {isTrialExpired
              ? expiredDescription
              : 'Esta seção reserva a estrutura dos três planos principais do Diafanís, que serão detalhados na próxima etapa.'}
          </p>
        </section>

        <section className="plans-grid" aria-label="Planos principais do Diafanís">
          {PLAN_SLOTS.map((plan) => (
            <article
              key={plan.name}
              className={plan.featured ? 'plan-card plan-card--featured' : 'plan-card'}
            >
              <div>
                <p className="plan-card-tier">{plan.tier}</p>
                <h2>{plan.name}</h2>
                <p className="plan-card-summary">{plan.summary}</p>
                <ul className="plan-card-features">
                  {plan.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <p className="plan-card-status">Condições e contratação em breve</p>
            </article>
          ))}
        </section>

        <div className="plans-footer-actions">
          {!isTrialExpired && (
            <BrandButton shape="rectangular" asChild>
              <Link to="/dashboard">Voltar ao sistema</Link>
            </BrandButton>
          )}
          <Link to="/" className="plans-secondary-link">
            Voltar ao site institucional
          </Link>
        </div>
      </main>
    </div>
  );
}

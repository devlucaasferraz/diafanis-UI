import * as React from 'react';
import { Check, Copy, KeyRound, RefreshCw, UserPlus } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  USER_ROLE_LABELS,
  type EscritorioSummary,
  type OfficeRole,
} from '@/features/auth/types';
import { Button } from '@/features/ui/button';
import { ApiError } from '@/shared/api-client';
import {
  createCollaborator,
  deactivateCollaborator,
  fetchAdminEscritorios,
  fetchCollaborators,
  regenerateInviteCode,
  updateCollaborator,
  type Collaborator,
} from './api';

const OFFICE_ROLE_OPTIONS: { value: OfficeRole; label: string; hint: string }[] = [
  {
    value: 'ADVOGADO',
    label: 'Advogado',
    hint: 'Acesso completo a processos, prazos, clientes, triagem e financeiro.',
  },
  {
    value: 'ASSISTENTE',
    label: 'Assistente / Estagiário',
    hint: 'Opera clientes, agenda, prazos e triagem; sem acesso financeiro nem exclusão.',
  },
  {
    value: 'GESTOR',
    label: 'Gestor / Sócio',
    hint: 'Acesso total ao escritório, financeiro, planos e gestão da equipe.',
  },
];

export function TeamPage() {
  const { user, escritorio, isAdmin, refreshProfile } = useAuth();
  const [collaborators, setCollaborators] = React.useState<Collaborator[]>([]);
  const [adminOffices, setAdminOffices] = React.useState<EscritorioSummary[]>([]);
  const [selectedOfficeId, setSelectedOfficeId] = React.useState<string>('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = React.useState(false);
  const [regeneratingInvite, setRegeneratingInvite] = React.useState(false);
  const [overrideInviteCode, setOverrideInviteCode] = React.useState<string | null>(null);

  const [nome, setNome] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [regOab, setRegOab] = React.useState('');
  const [role, setRole] = React.useState<OfficeRole>('ADVOGADO');
  const [password, setPassword] = React.useState('');

  const loadData = React.useCallback(
    async (officeFilter?: string) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        if (isAdmin) {
          const [offices, list] = await Promise.all([
            fetchAdminEscritorios(),
            fetchCollaborators(officeFilter || undefined),
          ]);
          setAdminOffices(offices);
          setCollaborators(list);
          if (!officeFilter && offices.length > 0 && !selectedOfficeId) {
            setSelectedOfficeId(offices[0].id);
          }
        } else {
          const list = await fetchCollaborators();
          setCollaborators(list);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Não foi possível carregar os colaboradores.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [isAdmin, selectedOfficeId]
  );

  React.useEffect(() => {
    void loadData(isAdmin ? selectedOfficeId : undefined);
  }, [isAdmin, selectedOfficeId, loadData]);

  const activeOffice = isAdmin
    ? adminOffices.find((o) => o.id === selectedOfficeId) ?? null
    : escritorio;

  const displayedInviteCode =
    overrideInviteCode && !isAdmin
      ? overrideInviteCode
      : activeOffice?.codigo_convite ?? null;

  const handleCopyInvite = async () => {
    if (!displayedInviteCode) return;
    try {
      await navigator.clipboard.writeText(displayedInviteCode);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setCopiedInvite(false);
    }
  };

  const handleRegenerateInvite = async () => {
    if (regeneratingInvite) return;
    setRegeneratingInvite(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updatedOffice = await regenerateInviteCode(isAdmin ? selectedOfficeId : undefined);
      if (isAdmin) {
        setAdminOffices((prev) =>
          prev.map((office) => (office.id === updatedOffice.id ? updatedOffice : office))
        );
      } else {
        setOverrideInviteCode(updatedOffice.codigo_convite ?? null);
        void refreshProfile();
      }
      setSuccessMessage('Novo código de convite gerado. O código anterior foi invalidado.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível gerar um novo código de convite.'
      );
    } finally {
      setRegeneratingInvite(false);
    }
  };

  const activeCount = collaborators.filter((c) => c.is_active).length;
  const maxColaboradores = activeOffice?.max_colaboradores ?? 5;
  const isAtLimit = !isAdmin && activeCount >= maxColaboradores;

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || isAtLimit) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (nome.trim().length < 2) {
      setErrorMessage('Informe o nome completo do colaborador.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Informe o e-mail do colaborador.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('A senha inicial deve conter pelo menos 8 caracteres com letra e número.');
      return;
    }
    if (isAdmin && !selectedOfficeId) {
      setErrorMessage('Selecione o escritório ao qual o colaborador será vinculado.');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createCollaborator({
        nome: nome.trim(),
        email: email.trim(),
        password,
        role,
        reg_oab: regOab.trim(),
        ...(isAdmin && selectedOfficeId ? { escritorio: selectedOfficeId } : {}),
      });
      setCollaborators((prev) => [created, ...prev]);
      setNome('');
      setEmail('');
      setRegOab('');
      setRole('ADVOGADO');
      setPassword('');
      setSuccessMessage(`Colaborador ${created.nome} cadastrado com sucesso.`);
      void refreshProfile();
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = Object.values(err.fieldErrors)[0];
        setErrorMessage(firstField || err.message);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Não foi possível cadastrar o colaborador.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async (member: Collaborator, nextRole: OfficeRole) => {
    if (member.role === nextRole) return;
    setBusyId(member.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await updateCollaborator(member.id, { role: nextRole });
      setCollaborators((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSuccessMessage(`Perfil de ${updated.nome} alterado para ${USER_ROLE_LABELS[updated.role]}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível atualizar o perfil do colaborador.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (member: Collaborator) => {
    setBusyId(member.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = member.is_active
        ? await deactivateCollaborator(member.id)
        : await updateCollaborator(member.id, { is_active: true });
      setCollaborators((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSuccessMessage(
        updated.is_active
          ? `Acesso de ${updated.nome} reativado.`
          : `Acesso de ${updated.nome} desativado e sessões revogadas.`
      );
      void refreshProfile();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível alterar o status do colaborador.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="flex flex-col gap-3 border-b border-border/50 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {activeOffice ? activeOffice.nome : 'Gestão de acessos'}
          </p>
          <h1 className="mt-1.5 text-2xl font-medium tracking-tight text-foreground">
            Equipe do escritório
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre advogados, assistentes e sócios com isolamento automático por escritório.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {isAdmin && adminOffices.length > 0 && (
            <label className="flex items-center gap-2">
              <span className="font-medium text-foreground">Escritório:</span>
              <select
                aria-label="Filtrar por escritório"
                value={selectedOfficeId}
                onChange={(e) => setSelectedOfficeId(e.target.value)}
                className="h-9 rounded-lg border border-border bg-background px-3 text-xs text-foreground"
              >
                {adminOffices.map((office) => (
                  <option key={office.id} value={office.id}>
                    {office.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="rounded-lg border border-border/60 bg-card px-3.5 py-2 text-right">
            <span className="block text-[11px] text-muted-foreground">Colaboradores ativos</span>
            <span className="text-sm font-semibold text-foreground">
              {activeCount} / {maxColaboradores}
            </span>
          </div>
        </div>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300"
        >
          {successMessage}
        </div>
      )}

      {displayedInviteCode && (
        <section
          aria-label="Código de convite do escritório"
          className="mt-6 flex flex-col gap-3 rounded-xl border border-border/60 bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-foreground">
                Código de convite da organização
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Compartilhe este código com advogados e assistentes para entrarem direto no
                escritório pelo cadastro.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <code className="rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs font-semibold tracking-widest text-foreground">
              {displayedInviteCode}
            </code>
            <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyInvite()}>
              {copiedInvite ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
              {copiedInvite ? 'Copiado' : 'Copiar código'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={regeneratingInvite}
              onClick={() => void handleRegenerateInvite()}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              {regeneratingInvite ? 'Gerando...' : 'Gerar novo'}
            </Button>
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[340px_1fr]">
        {/* Form: New Collaborator */}
        <section
          aria-labelledby="new-collaborator-heading"
          className="rounded-xl border border-border/60 bg-card p-6 h-fit"
        >
          <div className="flex items-center gap-2.5">
            <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 id="new-collaborator-heading" className="text-sm font-semibold text-foreground">
              Adicionar colaborador
            </h2>
          </div>

          <form onSubmit={(e) => void handleCreate(e)} className="mt-5 flex flex-col gap-4">
            <div>
              <label htmlFor="colab-nome" className="block text-xs font-medium text-foreground">
                Nome completo
              </label>
              <input
                id="colab-nome"
                type="text"
                required
                maxLength={100}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Dr. Rafael Nogueira"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="colab-email" className="block text-xs font-medium text-foreground">
                E-mail corporativo
              </label>
              <input
                id="colab-email"
                type="email"
                required
                maxLength={100}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rafael@escritorio.com.br"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="colab-role" className="block text-xs font-medium text-foreground">
                  Perfil
                </label>
                <select
                  id="colab-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as OfficeRole)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  {OFFICE_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="colab-oab" className="block text-xs font-medium text-foreground">
                  OAB (opcional)
                </label>
                <input
                  id="colab-oab"
                  type="text"
                  maxLength={12}
                  value={regOab}
                  onChange={(e) => setRegOab(e.target.value)}
                  placeholder="OAB/PE 1234"
                  className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {OFFICE_ROLE_OPTIONS.find((opt) => opt.value === role)?.hint}
            </p>

            <div>
              <label htmlFor="colab-password" className="block text-xs font-medium text-foreground">
                Senha inicial
              </label>
              <input
                id="colab-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mín. 8 caracteres (letra e número)"
                className="mt-1.5 h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            {isAtLimit && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Limite de {maxColaboradores} colaboradores ativos atingido no período de teste.
              </p>
            )}

            <Button type="submit" disabled={isSubmitting || isAtLimit} className="w-full">
              {isSubmitting ? 'Cadastrando...' : 'Cadastrar colaborador'}
            </Button>
          </form>
        </section>

        {/* List: Current Collaborators */}
        <section
          aria-labelledby="collaborators-list-heading"
          className="rounded-xl border border-border/60 bg-card overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-border/50 px-6 py-4">
            <h2 id="collaborators-list-heading" className="text-sm font-semibold text-foreground">
              Colaboradores cadastrados
            </h2>
            <span className="text-xs text-muted-foreground">
              {collaborators.length} {collaborators.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>

          {isLoading ? (
            <div className="px-6 py-12 text-center text-xs text-muted-foreground">
              Carregando equipe...
            </div>
          ) : collaborators.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-muted-foreground">
              Nenhum colaborador cadastrado para este escritório ainda.
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {collaborators.map((member) => {
                const isSelf = member.id === user?.id;
                const isBusy = busyId === member.id;
                return (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-foreground">
                          {member.nome}
                        </p>
                        {isSelf && (
                          <span className="text-[11px] text-muted-foreground">(você)</span>
                        )}
                        {!member.is_active && (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            · Inativo
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {member.email}
                        {member.reg_oab ? ` · ${member.reg_oab}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <select
                        aria-label={`Perfil de ${member.nome}`}
                        value={member.role}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleRoleChange(member, e.target.value as OfficeRole)
                        }
                        className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground disabled:opacity-50"
                      >
                        {OFFICE_ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {USER_ROLE_LABELS[opt.value]}
                          </option>
                        ))}
                      </select>

                      <Button
                        type="button"
                        variant={member.is_active ? 'outline' : 'secondary'}
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleToggleActive(member)}
                      >
                        {member.is_active ? 'Desativar' : 'Reativar'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

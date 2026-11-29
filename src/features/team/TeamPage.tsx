import * as React from 'react';
import { Ban, Check, Copy, KeyRound, Plus, UserPlus } from 'lucide-react';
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
  createOfficeInvite,
  deactivateCollaborator,
  fetchAdminEscritorios,
  fetchCollaborators,
  fetchOfficeInvites,
  revokeOfficeInvite,
  updateCollaborator,
  type Collaborator,
  type OfficeInvite,
  type OfficeInviteStatus,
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

const INVITE_STATUS_LABELS: Record<OfficeInviteStatus, string> = {
  DISPONIVEL: 'Disponível',
  UTILIZADO: 'Utilizado',
  EXPIRADO: 'Expirado',
  REVOGADO: 'Revogado',
};

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function TeamPage() {
  const { user, escritorio, isAdmin, refreshProfile } = useAuth();
  const [collaborators, setCollaborators] = React.useState<Collaborator[]>([]);
  const [invites, setInvites] = React.useState<OfficeInvite[]>([]);
  const [adminOffices, setAdminOffices] = React.useState<EscritorioSummary[]>([]);
  const [selectedOfficeId, setSelectedOfficeId] = React.useState<string>('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Convites de uso único
  const [inviteRole, setInviteRole] = React.useState<OfficeRole>('ADVOGADO');
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [isCreatingInvite, setIsCreatingInvite] = React.useState(false);
  const [copiedInviteId, setCopiedInviteId] = React.useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = React.useState<string | null>(null);

  // Cadastro direto de colaborador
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
          const [offices, list, inviteList] = await Promise.all([
            fetchAdminEscritorios(),
            fetchCollaborators(officeFilter || undefined),
            fetchOfficeInvites(officeFilter || undefined),
          ]);
          setAdminOffices(offices);
          setCollaborators(list);
          setInvites(inviteList);
          if (!officeFilter && offices.length > 0 && !selectedOfficeId) {
            setSelectedOfficeId(offices[0].id);
          }
        } else {
          const [list, inviteList] = await Promise.all([
            fetchCollaborators(),
            fetchOfficeInvites(),
          ]);
          setCollaborators(list);
          setInvites(inviteList);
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

  const activeCount = collaborators.filter((c) => c.is_active).length;
  const maxColaboradores = activeOffice?.max_colaboradores ?? 5;
  const isAtLimit = !isAdmin && activeCount >= maxColaboradores;

  const handleCreateInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCreatingInvite) return;
    if (isAdmin && !selectedOfficeId) {
      setErrorMessage('Selecione o escritório para gerar o convite.');
      return;
    }

    setIsCreatingInvite(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const created = await createOfficeInvite({
        role: inviteRole,
        email_destino: inviteEmail.trim() || undefined,
        ...(isAdmin && selectedOfficeId ? { escritorio: selectedOfficeId } : {}),
      });
      setInvites((prev) => [created, ...prev]);
      setInviteEmail('');
      setSuccessMessage(
        `Convite único ${created.codigo} gerado para o perfil ${USER_ROLE_LABELS[created.role]}.`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const firstField = Object.values(err.fieldErrors)[0];
        setErrorMessage(firstField || err.message);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Não foi possível gerar o convite de uso único.'
        );
      }
    } finally {
      setIsCreatingInvite(false);
    }
  };

  const handleCopyInvite = async (invite: OfficeInvite) => {
    try {
      await navigator.clipboard.writeText(invite.codigo);
      setCopiedInviteId(invite.id);
      window.setTimeout(() => {
        setCopiedInviteId((current) => (current === invite.id ? null : current));
      }, 2000);
    } catch {
      setCopiedInviteId(null);
    }
  };

  const handleRevokeInvite = async (invite: OfficeInvite) => {
    setBusyInviteId(invite.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const updated = await revokeOfficeInvite(invite.id);
      setInvites((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSuccessMessage(`Convite ${updated.codigo} revogado com sucesso.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível revogar o convite.'
      );
    } finally {
      setBusyInviteId(null);
    }
  };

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
          : `Acesso de ${updated.nome} desativado e sessões OAuth 2.0 revogadas.`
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
            Gere convites de uso único travados por perfil ou gerencie colaboradores do escritório.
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

      {/* Convites de uso único travados por role */}
      <section
        aria-labelledby="office-invites-heading"
        className="mt-6 rounded-xl border border-border/60 bg-card overflow-hidden"
      >
        <div className="flex flex-col gap-4 border-b border-border/50 px-6 py-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 id="office-invites-heading" className="text-sm font-semibold text-foreground">
                Convites de uso único
              </h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Cada código aleatório expira em 7 dias, funciona uma única vez e só pode ser utilizado
              por quem selecionar exatamente o perfil autorizado.
            </p>
          </div>

          <form
            onSubmit={(e) => void handleCreateInvite(e)}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
          >
            <div>
              <label htmlFor="invite-role" className="block text-[11px] font-medium text-foreground">
                Perfil autorizado
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OfficeRole)}
                className="mt-1 h-9 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {OFFICE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="invite-email" className="block text-[11px] font-medium text-foreground">
                Restringir a e-mail (opcional)
              </label>
              <input
                id="invite-email"
                type="email"
                maxLength={100}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colaborador@escritorio.com.br"
                className="mt-1 h-9 w-full sm:w-56 rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <Button type="submit" size="sm" disabled={isCreatingInvite} className="h-9 shrink-0">
              <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {isCreatingInvite ? 'Gerando...' : 'Gerar código único'}
            </Button>
          </form>
        </div>

        {isLoading ? (
          <div className="px-6 py-8 text-center text-xs text-muted-foreground">
            Carregando convites...
          </div>
        ) : invites.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-muted-foreground">
            Nenhum convite de uso único emitido ainda. Selecione o perfil acima para gerar o
            primeiro código.
          </div>
        ) : (
          <div className="divide-y divide-border/40">
            {invites.map((invite) => {
              const isBusy = busyInviteId === invite.id;
              const isAvailable = invite.status === 'DISPONIVEL';
              return (
                <div
                  key={invite.id}
                  className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <code
                      className={
                        isAvailable
                          ? 'rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-foreground'
                          : 'rounded-lg border border-border/50 bg-muted/40 px-2.5 py-1 font-mono text-xs tracking-wider text-muted-foreground line-through'
                      }
                    >
                      {invite.codigo}
                    </code>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground">
                        {USER_ROLE_LABELS[invite.role]}
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          · {INVITE_STATUS_LABELS[invite.status]}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {invite.status === 'UTILIZADO' && invite.used_by_nome
                          ? `Usado por ${invite.used_by_nome} (${invite.used_by_email}) em ${formatShortDate(invite.used_at)}`
                          : invite.email_destino
                            ? `Restrito a ${invite.email_destino} · Validade: ${formatShortDate(invite.expires_at)}`
                            : `Uso único · Validade: ${formatShortDate(invite.expires_at)}`}
                      </p>
                    </div>
                  </div>

                  {isAvailable && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCopyInvite(invite)}
                      >
                        {copiedInviteId === invite.id ? (
                          <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {copiedInviteId === invite.id ? 'Copiado' : 'Copiar'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleRevokeInvite(invite)}
                      >
                        <Ban className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Revogar
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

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

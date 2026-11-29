import { useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Building2,
  Check,
  ClipboardList,
  Mail,
  Scale,
} from 'lucide-react';
import { BrandButton } from '@/features/ui/brand-button';
import { ApiError } from '@/shared/api-client';
import { useAuth } from './AuthContext';
import { confirmEmailCode, requestEmailCode } from './api';
import { AuthField } from './AuthFields';
import { AuthLayout } from './AuthLayout';
import { AuthResult } from './AuthResult';
import { PinInput } from './PinInput';
import { SocialLogin, type SocialProvider } from './SocialLogin';
import type { AuthUser, OfficeRole } from './types';
import {
  pinSchema,
  signupAccountSchema,
  signupInviteSchema,
  signupOrgSchema,
} from './validation';

type SignupStep = 'welcome' | 'account' | 'verify' | 'role' | 'setup' | 'complete';

const ROLE_OPTIONS: {
  value: OfficeRole;
  title: string;
  description: string;
  icon: typeof Building2;
}[] = [
  {
    value: 'GESTOR',
    title: 'Sou gestor / sócio',
    description: 'Criar e gerenciar um escritório.',
    icon: Building2,
  },
  {
    value: 'ADVOGADO',
    title: 'Sou advogado',
    description: 'Entrar em um escritório por convite.',
    icon: Scale,
  },
  {
    value: 'ASSISTENTE',
    title: 'Sou assistente / estagiário',
    description: 'Apoiar a equipe de um escritório.',
    icon: ClipboardList,
  },
];

interface AccountDraft {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface OrgDraft {
  escritorioNome: string;
  cnpj: string;
  telefone: string;
  endereco: string;
  cidade: string;
  uf: string;
  cep: string;
  regOab: string;
}

export function SignupFlow() {
  const { registerTrial } = useAuth();
  const [step, setStep] = useState<SignupStep>('welcome');
  const [provider, setProvider] = useState<SocialProvider | null>(null);
  const [selectedRole, setSelectedRole] = useState<OfficeRole | null>(null);
  const [accountDraft, setAccountDraft] = useState<AccountDraft>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [orgDraft, setOrgDraft] = useState<OrgDraft>({
    escritorioNome: '',
    cnpj: '',
    telefone: '',
    endereco: '',
    cidade: '',
    uf: '',
    cep: '',
    regOab: '',
  });
  const [inviteCode, setInviteCode] = useState('');
  const [collabOab, setCollabOab] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [emailConflict, setEmailConflict] = useState(false);
  const [resent, setResent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [challengeId, setChallengeId] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [createdUser, setCreatedUser] = useState<AuthUser | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const goToStep = (next: SignupStep) => {
    setErrors({});
    setFormError(null);
    setEmailConflict(false);
    setStep(next);
    requestAnimationFrame(() => {
      if (next === 'account') document.getElementById('signup-name')?.focus();
      else if (next === 'verify') document.getElementById('pin-0')?.focus();
      else if (next === 'setup') {
        document
          .getElementById(selectedRole === 'GESTOR' ? 'signup-org-name' : 'signup-invite-code')
          ?.focus();
      } else headingRef.current?.focus();
    });
  };

  const handleAccountSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form));
    const result = signupAccountSchema.safeParse(raw);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        const key = String(issue.path[0]);
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      });
      setErrors(nextErrors);
      setFormError(null);
      (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement | null)?.focus();
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const challenge = await requestEmailCode(result.data.email);
      setChallengeId(challenge.challenge_id);
      setVerificationToken('');
      setAccountDraft(result.data);
      setResent(false);
      goToStep('verify');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível enviar o código.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const result = pinSchema.safeParse(raw);
    if (!result.success) {
      setErrors({ pin: result.error.issues[0]?.message || 'Informe os 6 dígitos do código.' });
      document.getElementById('pin-0')?.focus();
      return;
    }
    setIsSubmitting(true);
    try {
      setVerificationToken(await confirmEmailCode(challengeId, result.data.pin));
      goToStep('role');
    } catch (err) {
      setErrors({ pin: err instanceof Error ? err.message : 'Não foi possível confirmar o código.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resendCode = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrors({});
    setFormError(null);
    setResent(false);
    try {
      const challenge = await requestEmailCode(accountDraft.email);
      setChallengeId(challenge.challenge_id);
      setVerificationToken('');
      setResent(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível reenviar o código.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRole) {
      setFormError('Selecione como você atua no escritório para continuar.');
      return;
    }
    goToStep('setup');
  };

  const handleFinalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || !selectedRole) return;

    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form));

    setErrors({});
    setFormError(null);
    setEmailConflict(false);

    if (selectedRole === 'GESTOR') {
      const parsed = signupOrgSchema.safeParse(raw);
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        parsed.error.issues.forEach((issue) => {
          const key = String(issue.path[0]);
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        });
        setErrors(nextErrors);
        (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement | null)?.focus();
        return;
      }

      setOrgDraft(parsed.data);
      setIsSubmitting(true);
      try {
        const user = await registerTrial({
          email_verification_token: verificationToken,
          nome: accountDraft.name,
          email: accountDraft.email,
          password: accountDraft.password,
          role: 'GESTOR',
          escritorio_nome: parsed.data.escritorioNome,
          cnpj: parsed.data.cnpj || undefined,
          telefone: parsed.data.telefone || undefined,
          endereco: parsed.data.endereco || undefined,
          cidade: parsed.data.cidade || undefined,
          uf: parsed.data.uf ? parsed.data.uf.toUpperCase() : undefined,
          cep: parsed.data.cep || undefined,
          reg_oab: parsed.data.regOab || undefined,
        });
        setCreatedUser(user);
        goToStep('complete');
      } catch (err) {
        handleApiRegistrationError(err);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const parsedInvite = signupInviteSchema.safeParse(raw);
    if (!parsedInvite.success) {
      const nextErrors: Record<string, string> = {};
      parsedInvite.error.issues.forEach((issue) => {
        const key = String(issue.path[0]);
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      });
      setErrors(nextErrors);
      (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement | null)?.focus();
      return;
    }

    setInviteCode(parsedInvite.data.codigoConvite.toUpperCase());
    setCollabOab(parsedInvite.data.regOab);
    setIsSubmitting(true);
    try {
      const user = await registerTrial({
        email_verification_token: verificationToken,
        nome: accountDraft.name,
        email: accountDraft.email,
        password: accountDraft.password,
        role: selectedRole,
        codigo_convite: parsedInvite.data.codigoConvite.toUpperCase(),
        reg_oab: selectedRole === 'ADVOGADO' ? parsedInvite.data.regOab || undefined : undefined,
      });
      setCreatedUser(user);
      goToStep('complete');
    } catch (err) {
      handleApiRegistrationError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApiRegistrationError = (err: unknown) => {
    if (err instanceof ApiError) {
      const mapped: Record<string, string> = {};
      if (err.fieldErrors.escritorio_nome) mapped.escritorioNome = err.fieldErrors.escritorio_nome;
      if (err.fieldErrors.cnpj) mapped.cnpj = err.fieldErrors.cnpj;
      if (err.fieldErrors.cep) mapped.cep = err.fieldErrors.cep;
      if (err.fieldErrors.uf) mapped.uf = err.fieldErrors.uf;
      if (err.fieldErrors.codigo_convite) mapped.codigoConvite = err.fieldErrors.codigo_convite;

      if (err.code === 'invite_role_mismatch') {
        setFormError(err.message);
      } else if (err.code === 'invite_email_mismatch' || err.fieldErrors.email) {
        setEmailConflict(true);
        setFormError(err.fieldErrors.email || err.message);
      } else if (Object.keys(mapped).length > 0) {
        setErrors(mapped);
      } else {
        setFormError(err.message);
      }
    } else {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o cadastro. Tente novamente.'
      );
    }
  };

  const isWide = step === 'role' || (step === 'setup' && selectedRole === 'GESTOR');

  const headerAction =
    step === 'complete' ? undefined : (
      <p className="auth-switch">
        Já tem uma conta? <Link to="/login">Entrar</Link>
      </p>
    );


  return (
    <AuthLayout
      headerAction={headerAction}
      hideHeader={step === 'complete'}
      contentWide={isWide}
    >
      {provider ? (
        <AuthResult title={`Acesso com ${provider} em breve.`} headingRef={headingRef}>
          <p>
            No momento, o cadastro no Diafanís é realizado por e-mail e senha para garantir o
            isolamento da sua organização.
          </p>
          <BrandButton
            shape="rectangular"
            fullWidth
            className="auth-primary"
            onClick={() => {
              setProvider(null);
              goToStep('account');
            }}
          >
            Continuar com e-mail
          </BrandButton>
          <button type="button" className="auth-text-button" onClick={() => setProvider(null)}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar às opções
          </button>
        </AuthResult>
      ) : step === 'welcome' ? (
        <div className="auth-welcome auth-step-frame">
          <h1>Comece seu teste de 30 dias.</h1>
          <div className="auth-methods">
            <SocialLogin
              onSelect={(value) => {
                setProvider(value);
                requestAnimationFrame(() => headingRef.current?.focus());
              }}
            />
            <button
              type="button"
              className="auth-email-option"
              onClick={() => goToStep('account')}
            >
              <span className="auth-option-content">
                <Mail size={20} aria-hidden="true" />
                <span>Continuar com e-mail</span>
              </span>
            </button>
          </div>
        </div>
      ) : step === 'account' ? (
        <div key="account" className="auth-step-frame">
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Crie sua conta.
            </h1>

          </header>
          <form onSubmit={handleAccountSubmit} noValidate className="auth-form">
            {formError && <p role="alert">{formError}</p>}
            <AuthField
              id="signup-name"
              name="name"
              label="Nome completo"
              autoComplete="name"
              placeholder="Seu nome completo"
              defaultValue={accountDraft.name}
              required
              maxLength={100}
              error={errors.name}
            />
            <AuthField
              id="signup-email"
              name="email"
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="voce@escritorio.com.br"
              defaultValue={accountDraft.email}
              required
              maxLength={254}
              error={errors.email}
            />
            <AuthField
              id="signup-password"
              name="password"
              label="Senha"
              type="password"
              autoComplete="new-password"
              placeholder="Crie sua senha"
              defaultValue={accountDraft.password}
              required
              error={errors.password}
              hint="Pelo menos 8 caracteres, com letra e número."
            />
            <AuthField
              id="signup-confirm"
              name="confirmPassword"
              label="Confirmar senha"
              type="password"
              autoComplete="new-password"
              placeholder="Repita a senha"
              defaultValue={accountDraft.confirmPassword}
              required
              error={errors.confirmPassword}
            />
            <BrandButton shape="rectangular" type="submit" fullWidth className="auth-primary" disabled={isSubmitting}>
              Prosseguir
            </BrandButton>
          </form>
          <button
            type="button"
            className="auth-text-button"
            onClick={() => {
              setErrors({});
              setFormError(null);
              setStep('welcome');
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Outras formas de acesso
          </button>
        </div>
      ) : step === 'verify' ? (
        <div key="verify" className="auth-recovery-pin auth-step-frame">
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Verifique seu e-mail.
            </h1>
            <p>
              Código enviado para <span className="auth-email-address">{accountDraft.email}</span>
            </p>
          </header>
          <form onSubmit={handleVerifySubmit} noValidate className="auth-form">
            <PinInput error={errors.pin} />
            <BrandButton shape="rectangular" type="submit" fullWidth className="auth-primary" disabled={isSubmitting}>
              Prosseguir
            </BrandButton>
          </form>
          <p className="auth-code-expiry">Válido por 10 minutos.</p>
          {formError && <p role="alert">{formError}</p>}
          <div className="auth-pin-resend">
            <span>Não recebeu?</span>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void resendCode()}
            >
              Reenviar código
            </button>
          </div>
          {resent && (
            <p role="status" className="auth-resend-status">
              Novo código enviado.
            </p>
          )}
          <button
            type="button"
            className="auth-text-button"
            onClick={() => goToStep('account')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar e-mail
          </button>
        </div>
      ) : step === 'role' ? (
        <div key="role" className="auth-step-frame">
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Como você atua no escritório?
            </h1>

          </header>
          <form onSubmit={handleRoleSubmit} noValidate>
            {formError && (
              <p role="alert" className="auth-form-alert" style={{ marginBottom: 16 }}>
                {formError}
              </p>
            )}
            <div
              role="radiogroup"
              aria-label="Seleção de perfil de acesso"
              className="auth-role-grid"
            >
              {ROLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedRole === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={
                      isSelected ? 'auth-role-card auth-role-card--selected' : 'auth-role-card'
                    }
                    onClick={() => {
                      setSelectedRole(option.value);
                      setFormError(null);
                    }}
                  >
                    <span className="auth-role-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="auth-role-copy">
                      <span className="auth-role-title">{option.title}</span>
                      <span className="auth-role-desc">{option.description}</span>
                    </span>
                    <span className="auth-role-radio" aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  </button>
                );
              })}
            </div>
            <BrandButton shape="rectangular" type="submit" fullWidth className="auth-primary">
              Prosseguir
            </BrandButton>
          </form>
          <button
            type="button"
            className="auth-text-button"
            onClick={() => goToStep('verify')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar
          </button>
        </div>
      ) : step === 'setup' && selectedRole === 'GESTOR' ? (
        <div key="setup-org" className="auth-step-frame">
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Cadastre seu escritório.
            </h1>

          </header>
          <form onSubmit={(e) => void handleFinalSubmit(e)} noValidate className="auth-form">
            {formError && (
              <div role="alert" className="auth-form-alert">
                <span>{formError}</span>
                {emailConflict && (
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => goToStep('account')}
                  >
                    Alterar e-mail
                  </button>
                )}
              </div>
            )}
            <AuthField
              id="signup-org-name"
              name="escritorioNome"
              label="Nome do escritório"
              autoComplete="organization"
              placeholder="Ex.: Silva & Associados Advocacia"
              defaultValue={orgDraft.escritorioNome}
              required
              maxLength={150}
              error={errors.escritorioNome}
            />
            <div className="auth-field-row">
              <AuthField
                id="signup-org-cnpj"
                name="cnpj"
                label="CNPJ"
                placeholder="00.000.000/0001-00"
                defaultValue={orgDraft.cnpj}
                maxLength={18}
                error={errors.cnpj}
              />
              <AuthField
                id="signup-org-phone"
                name="telefone"
                label="Telefone"
                type="tel"
                placeholder="(87) 99999-0000"
                defaultValue={orgDraft.telefone}
                maxLength={20}
                error={errors.telefone}
              />
            </div>
            <AuthField
              id="signup-org-address"
              name="endereco"
              label="Endereço"
              autoComplete="street-address"
              placeholder="Rua, número, sala ou bairro"
              defaultValue={orgDraft.endereco}
              maxLength={255}
              error={errors.endereco}
            />
            <div className="auth-field-row-3">
              <AuthField
                id="signup-org-city"
                name="cidade"
                label="Cidade"
                placeholder="Ex.: Petrolina"
                defaultValue={orgDraft.cidade}
                maxLength={100}
                error={errors.cidade}
              />
              <AuthField
                id="signup-org-uf"
                name="uf"
                label="UF"
                placeholder="PE"
                defaultValue={orgDraft.uf}
                maxLength={2}
                error={errors.uf}
              />
              <AuthField
                id="signup-org-cep"
                name="cep"
                label="CEP"
                placeholder="56300-000"
                defaultValue={orgDraft.cep}
                maxLength={9}
                error={errors.cep}
              />
            </div>
            <AuthField
              id="signup-org-oab"
              name="regOab"
              label="Registro OAB (opcional)"
              placeholder="Ex.: OAB/PE 1234"
              defaultValue={orgDraft.regOab}
              maxLength={12}
              error={errors.regOab}
            />
            <BrandButton
              shape="rectangular"
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="auth-primary"
            >
              {isSubmitting ? 'Criando escritório...' : 'Criar escritório'}
            </BrandButton>
          </form>
          <button type="button" className="auth-text-button" onClick={() => goToStep('role')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar perfil
          </button>
        </div>
      ) : step === 'setup' ? (
        <div key="setup-invite" className="auth-step-frame">
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Entre na sua organização.
            </h1>
            <p>Use o convite enviado pelo gestor.</p>
          </header>
          <form
            onSubmit={(e) => void handleFinalSubmit(e)}
            noValidate
            className="auth-form"
            style={{ textAlign: 'left' }}
          >
            {formError && (
              <div role="alert" className="auth-form-alert">
                <span>{formError}</span>

                {emailConflict && (
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => goToStep('account')}
                  >
                    Alterar e-mail
                  </button>
                )}
              </div>
            )}
            <div className="auth-invite-field">
              <AuthField
                id="signup-invite-code"
                name="codigoConvite"
                label="Código de convite de uso único"
                placeholder="Ex.: DFN-8K4P-2M9Q"
                defaultValue={inviteCode}
                required
                maxLength={20}
                error={errors.codigoConvite}

              />
            </div>
            {selectedRole === 'ADVOGADO' && (
              <AuthField
                id="signup-collab-oab"
                name="regOab"
                label="Registro OAB (opcional)"
                placeholder="Ex.: OAB/PE 5432"
                defaultValue={collabOab}
                maxLength={12}
                error={errors.regOab}
              />
            )}
            <BrandButton
              shape="rectangular"
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="auth-primary"
            >
              {isSubmitting ? 'Validando convite...' : 'Entrar no escritório'}
            </BrandButton>
          </form>
          <button type="button" className="auth-text-button" onClick={() => goToStep('role')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar perfil
          </button>
        </div>
      ) : (
        <div key="complete" className="auth-complete auth-step-frame">
          <h1 ref={headingRef} tabIndex={-1}>Sua conta está pronta.</h1>
          {createdUser?.escritorio?.nome && <p>{createdUser.escritorio.nome}</p>}
          <div className="auth-complete-actions">
            <BrandButton shape="rectangular" fullWidth asChild>
              <Link to="/dashboard">Ir para o dashboard</Link>
            </BrandButton>
            {createdUser?.is_gestor && (
              <Link to="/equipe" className="auth-text-button">Convidar equipe</Link>
            )}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

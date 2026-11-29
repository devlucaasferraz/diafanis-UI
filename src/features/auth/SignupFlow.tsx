import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Building2,
  Check,
  ClipboardList,
  Copy,
  Mail,
  Scale,
  Wrench,
} from 'lucide-react';
import { BrandButton } from '@/features/ui/brand-button';
import { BrandMark } from '@/features/ui/brand-mark';
import { ApiError } from '@/shared/api-client';
import { useAuth } from './AuthContext';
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

type SignupStep = 'welcome' | 'account' | 'verify' | 'role' | 'setup' | 'developing';

const DEMO_VERIFICATION_PIN = '123456';

const STEP_META: Record<
  Exclude<SignupStep, 'welcome'>,
  { index: number; label: string; artTitle: ReactNode }
> = {
  account: {
    index: 1,
    label: 'Dados da conta',
    artTitle: (
      <>
        Clareza em
        <br />
        cada detalhe.
      </>
    ),
  },
  verify: {
    index: 2,
    label: 'Verificação de e-mail',
    artTitle: (
      <>
        Segurança desde
        <br />o primeiro acesso.
      </>
    ),
  },
  role: {
    index: 3,
    label: 'Perfil de atuação',
    artTitle: (
      <>
        Cada papel com
        <br />o alcance certo.
      </>
    ),
  },
  setup: {
    index: 4,
    label: 'Organização',
    artTitle: (
      <>
        Seu escritório,
        <br />
        isolado por padrão.
      </>
    ),
  },
  developing: {
    index: 5,
    label: 'Próxima etapa',
    artTitle: (
      <>
        Ambiente pronto
        <br />
        para começar.
      </>
    ),
  },
};

const ROLE_OPTIONS: {
  value: OfficeRole;
  title: string;
  description: string;
  icon: typeof Building2;
}[] = [
  {
    value: 'GESTOR',
    title: 'Sou gestor / sócio',
    description: 'Quero cadastrar meu escritório, gerenciar a equipe e controlar o financeiro.',
    icon: Building2,
  },
  {
    value: 'ADVOGADO',
    title: 'Sou advogado',
    description: 'Vou entrar em um escritório existente usando um código de convite.',
    icon: Scale,
  },
  {
    value: 'ASSISTENTE',
    title: 'Sou assistente / estagiário',
    description: 'Vou apoiar clientes, prazos e documentos em um escritório existente.',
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
  const [createdUser, setCreatedUser] = useState<AuthUser | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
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

  const handleAccountSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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

    setAccountDraft(result.data);
    setResent(false);
    goToStep('verify');
  };

  const handleVerifySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const result = pinSchema.safeParse(raw);
    if (!result.success) {
      setErrors({ pin: result.error.issues[0]?.message || 'Informe os 6 dígitos do código.' });
      document.getElementById('pin-0')?.focus();
      return;
    }
    if (result.data.pin !== DEMO_VERIFICATION_PIN) {
      setErrors({ pin: 'Código inválido. Utilize 123456 no ambiente de demonstração.' });
      document.getElementById('pin-0')?.focus();
      return;
    }
    goToStep('role');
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
        goToStep('developing');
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
        nome: accountDraft.name,
        email: accountDraft.email,
        password: accountDraft.password,
        role: selectedRole,
        codigo_convite: parsedInvite.data.codigoConvite.toUpperCase(),
        reg_oab: selectedRole === 'ADVOGADO' ? parsedInvite.data.regOab || undefined : undefined,
      });
      setCreatedUser(user);
      goToStep('developing');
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

      if (err.fieldErrors.email) {
        setEmailConflict(true);
        setFormError(err.fieldErrors.email);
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

  const handleCopyInviteCode = async () => {
    const code = createdUser?.escritorio?.codigo_convite;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const activeMeta = step === 'welcome' ? null : STEP_META[step];
  const isWide = step === 'role' || (step === 'setup' && selectedRole === 'GESTOR');

  const headerAction =
    step === 'developing' ? undefined : (
      <p className="auth-switch">
        Já tem uma conta? <Link to="/login">Entrar</Link>
      </p>
    );

  const renderStepper = () => {
    if (!activeMeta) return null;
    const stepLabel =
      step === 'setup'
        ? selectedRole === 'GESTOR'
          ? 'Dados do escritório'
          : 'Código de convite'
        : activeMeta.label;
    return (
      <div className="auth-stepper" aria-label={`Etapa ${activeMeta.index} de 5: ${stepLabel}`}>
        <div className="auth-stepper-meta">
          <span>Etapa {activeMeta.index} de 5</span>
          <span className="auth-stepper-label">{stepLabel}</span>
        </div>
        <div className="auth-stepper-track" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <span
              key={n}
              className={
                n === activeMeta.index
                  ? 'auth-stepper-bar auth-stepper-bar--active'
                  : n < activeMeta.index
                    ? 'auth-stepper-bar auth-stepper-bar--done'
                    : 'auth-stepper-bar'
              }
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <AuthLayout
      headerAction={headerAction}
      hideHeader={step === 'developing'}
      artTitle={activeMeta?.artTitle}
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
          <BrandMark className="auth-brand-prism auth-welcome-mark" />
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
          {renderStepper()}
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Crie sua conta.
            </h1>
            <p>Informe seus dados básicos para iniciar sua jornada no Diafanís.</p>
          </header>
          <form onSubmit={handleAccountSubmit} noValidate className="auth-form">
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
            <BrandButton shape="rectangular" type="submit" fullWidth className="auth-primary">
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
          {renderStepper()}
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Verifique seu e-mail.
            </h1>
            <p>
              Enviamos um código de 6 dígitos para <strong>{accountDraft.email}</strong>.
            </p>
          </header>
          <form onSubmit={handleVerifySubmit} noValidate className="auth-form">
            <PinInput error={errors.pin} />
            <BrandButton shape="rectangular" type="submit" fullWidth className="auth-primary">
              Prosseguir
            </BrandButton>
          </form>
          <p className="auth-demo-note">
            Ambiente de demonstração: utilize o código <strong>123456</strong> enquanto o envio via
            Resend está em preparação.
          </p>
          <div className="auth-pin-resend">
            <span>Não recebeu?</span>
            <button
              type="button"
              onClick={() => {
                setResent(true);
                setErrors({});
              }}
            >
              Reenviar código
            </button>
          </div>
          {resent && (
            <p role="status" className="auth-resend-status">
              Um novo código de verificação foi reenviado para {accountDraft.email}.
            </p>
          )}
          <button
            type="button"
            className="auth-text-button"
            onClick={() => goToStep('account')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar dados da conta
          </button>
        </div>
      ) : step === 'role' ? (
        <div key="role" className="auth-step-centered auth-step-frame">
          {renderStepper()}
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Como você atua no escritório?
            </h1>
            <p>Escolha o perfil que melhor descreve sua função na operação jurídica.</p>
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
            Voltar à verificação
          </button>
        </div>
      ) : step === 'setup' && selectedRole === 'GESTOR' ? (
        <div key="setup-org" className="auth-step-frame">
          {renderStepper()}
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Cadastre seu escritório.
            </h1>
            <p>Configure os dados da organização para iniciar seu ambiente isolado de 30 dias.</p>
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
                    Voltar à Etapa 1 para alterar o e-mail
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
              {isSubmitting ? 'Criando escritório...' : 'Criar escritório e prosseguir'}
            </BrandButton>
          </form>
          <button type="button" className="auth-text-button" onClick={() => goToStep('role')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar perfil
          </button>
        </div>
      ) : step === 'setup' ? (
        <div key="setup-invite" className="auth-step-centered auth-step-frame">
          {renderStepper()}
          <header className="auth-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              Entre na sua organização.
            </h1>
            <p>
              Informe o código de convite fornecido pelo gestor do escritório para vincular seu
              acesso como{' '}
              <strong>
                {selectedRole === 'ADVOGADO' ? 'Advogado' : 'Assistente / Estagiário'}
              </strong>
              .
            </p>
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
                    Voltar à Etapa 1 para alterar o e-mail
                  </button>
                )}
              </div>
            )}
            <div className="auth-invite-field">
              <AuthField
                id="signup-invite-code"
                name="codigoConvite"
                label="Código de convite do escritório"
                placeholder="Ex.: ALFA-2026 ou DFN-8K4P2M"
                defaultValue={inviteCode}
                required
                maxLength={20}
                error={errors.codigoConvite}
                hint="O gestor encontra este código na aba Equipe do sistema."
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
              {isSubmitting ? 'Validando convite...' : 'Entrar no escritório e prosseguir'}
            </BrandButton>
          </form>
          <button type="button" className="auth-text-button" onClick={() => goToStep('role')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Alterar perfil
          </button>
        </div>
      ) : (
        <div key="developing" className="auth-dev-panel auth-step-frame">
          {renderStepper()}
          <BrandMark className="auth-brand-prism auth-dev-mark" />
          <p className="auth-dev-eyebrow">
            <Wrench size={12} aria-hidden="true" />
            <span>Em desenvolvimento</span>
          </p>
          <h1 ref={headingRef} tabIndex={-1}>
            Etapa de boas-vindas em desenvolvimento.
          </h1>
          <p>
            Sua conta foi criada e vinculada{' '}
            {createdUser?.escritorio?.nome ? (
              <>
                ao escritório <strong>{createdUser.escritorio.nome}</strong>
              </>
            ) : (
              'com sucesso'
            )}
            . Os próximos passos de personalização inicial da plataforma serão especificados em
            breve.
          </p>

          {createdUser?.escritorio?.codigo_convite && (
            <div className="auth-dev-invite-box">
              <span className="auth-dev-invite-label">Código de convite da sua organização</span>
              <div className="auth-dev-invite-row">
                <span className="auth-dev-invite-code">
                  {createdUser.escritorio.codigo_convite}
                </span>
                <button
                  type="button"
                  className="auth-dev-copy-btn"
                  onClick={() => void handleCopyInviteCode()}
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="auth-dev-actions">
            <BrandButton shape="rectangular" fullWidth asChild>
              <Link to="/dashboard">Ir para o dashboard</Link>
            </BrandButton>
            <Link to="/" className="auth-text-button">
              <ArrowLeft size={16} aria-hidden="true" />
              Voltar ao site institucional
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

import { BrandMark } from '@/features/ui/brand-mark';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Mail } from 'lucide-react';
import { BrandButton } from '@/features/ui/brand-button';
import { ApiError } from '@/shared/api-client';
import { useAuth } from './AuthContext';
import { AuthResult } from './AuthResult';
import { AuthLayout } from './AuthLayout';
import { AuthField } from './AuthFields';
import { SocialLogin, type SocialProvider } from './SocialLogin';
import { loginSchema, signupSchema } from './validation';

export type AuthMode = 'login' | 'signup';
const copy = {
  login: {
    title: 'Bom ter você de volta.',
    description: 'Entre na sua conta para continuar.',
    action: 'Entrar',
    pending: 'Entrando...',
  },
  signup: {
    title: 'Comece seus 30 dias de teste.',
    description: 'Crie sua conta no Diafanís e experimente a plataforma com ambiente isolado.',
    action: 'Iniciar teste de 30 dias',
    pending: 'Criando conta...',
  },
};

export function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const { login, registerTrial } = useAuth();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailStep, setEmailStep] = useState(false);
  const [provider, setProvider] = useState<SocialProvider | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const isAccess = mode === 'login' || mode === 'signup';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const schema = { login: loginSchema, signup: signupSchema }[mode];
    const result = schema.safeParse(values);
    if (!result.success) {
      const next: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        const field = String(issue.path[0]);
        if (!next[field]) next[field] = issue.message;
      });
      setErrors(next);
      setFormError(null);
      (form.elements.namedItem(Object.keys(next)[0]) as HTMLInputElement | null)?.focus();
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        const parsed = result.data as { email: string; password: string };
        const user = await login({ email: parsed.email, password: parsed.password });
        form.reset();
        if (!user.is_admin && user.is_trial_expired) {
          void navigate({ to: '/planos' });
        } else {
          void navigate({ to: '/dashboard' });
        }
        return;
      }

      const parsed = result.data as {
        name: string;
        escritorioName?: string;
        email: string;
        password: string;
      };
      await registerTrial({
        nome: parsed.name,
        email: parsed.email,
        password: parsed.password,
        ...(parsed.escritorioName ? { escritorio_nome: parsed.escritorioName } : {}),
      });
      form.reset();
      void navigate({ to: '/dashboard' });
    } catch (err) {
      if (err instanceof ApiError) {
        const mappedFields: Record<string, string> = {};
        if (err.fieldErrors.nome) mappedFields.name = err.fieldErrors.nome;
        if (err.fieldErrors.escritorio_nome) {
          mappedFields.escritorioName = err.fieldErrors.escritorio_nome;
        }
        if (err.fieldErrors.email) mappedFields.email = err.fieldErrors.email;
        if (err.fieldErrors.password) mappedFields.password = err.fieldErrors.password;
        if (Object.keys(mappedFields).length > 0) {
          setErrors(mappedFields);
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Não foi possível concluir a solicitação. Tente novamente.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectProvider = (value: SocialProvider) => {
    formRef.current?.reset();
    setErrors({});
    setFormError(null);
    setProvider(value);
    requestAnimationFrame(() => heading.current?.focus());
  };

  const accessSwitch = isAccess ? (
    <p className="auth-switch">
      {mode === 'login' ? 'Não tem uma conta?' : 'Já tem uma conta?'}{' '}
      <Link to={mode === 'login' ? '/cadastro' : '/login'}>
        {mode === 'login' ? 'Criar conta' : 'Entrar'}
      </Link>
    </p>
  ) : undefined;

  const chooseEmail = () => {
    setProvider(null);
    setEmailStep(true);
    setFormError(null);
    requestAnimationFrame(() =>
      document.getElementById(mode === 'signup' ? 'auth-name' : 'auth-email')?.focus()
    );
  };

  return (
    <AuthLayout headerAction={accessSwitch}>
      {provider ? (
        <AuthResult title={`Acesso com ${provider} em breve.`} headingRef={heading}>
          <p>
            No momento, o acesso ao Diafanís é realizado por e-mail e senha para garantir o
            isolamento da sua conta.
          </p>
          <BrandButton
            shape="rectangular"
            fullWidth
            className="auth-primary"
            onClick={chooseEmail}
          >
            Continuar com e-mail
          </BrandButton>
          <button type="button" className="auth-text-button" onClick={() => setProvider(null)}>
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar às opções
          </button>
        </AuthResult>
      ) : isAccess && !emailStep ? (
        <div className="auth-welcome">
          <BrandMark className="auth-brand-prism auth-welcome-mark" />
          <h1>
            {mode === 'login' ? 'Boas-vindas ao Diafanís.' : 'Comece seu teste de 30 dias.'}
          </h1>
          <div className="auth-methods">
            <SocialLogin onSelect={selectProvider} />
            <button type="button" className="auth-email-option" onClick={chooseEmail}>
              <span className="auth-option-content">
                <Mail size={20} aria-hidden="true" />
                <span>Continuar com e-mail</span>
              </span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <header className="auth-heading">
            <h1>{copy[mode].title}</h1>
            <p>{copy[mode].description}</p>
          </header>
          <form ref={formRef} onSubmit={(e) => void submit(e)} noValidate className="auth-form">
            {formError && (
              <p role="alert" className="auth-form-alert">
                {formError}
              </p>
            )}
            {mode === 'signup' && (
              <>
                <AuthField
                  id="auth-name"
                  name="name"
                  label="Seu nome"
                  autoComplete="name"
                  placeholder="Nome completo"
                  required
                  maxLength={100}
                  error={errors.name}
                />
                <AuthField
                  id="auth-office"
                  name="escritorioName"
                  label="Nome do escritório"
                  autoComplete="organization"
                  placeholder="Ex.: Silva & Associados (opcional)"
                  maxLength={150}
                  error={errors.escritorioName}
                />
              </>
            )}
            <AuthField
              id="auth-email"
              name="email"
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="voce@escritorio.com.br"
              required
              maxLength={254}
              error={errors.email}
            />
            <AuthField
              id="auth-password"
              name="password"
              label="Senha"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? 'Sua senha' : 'Crie sua senha'}
              required
              error={errors.password}
              hint={mode !== 'login' ? 'Pelo menos 8 caracteres, com letra e número.' : undefined}
            />
            {mode === 'signup' && (
              <AuthField
                id="auth-confirm"
                name="confirmPassword"
                label="Confirmar senha"
                type="password"
                autoComplete="new-password"
                placeholder="Repita a senha"
                required
                error={errors.confirmPassword}
              />
            )}
            {mode === 'login' && (
              <Link to="/esqueci-senha" className="auth-forgot">
                Esqueci minha senha
              </Link>
            )}
            <BrandButton
              shape="rectangular"
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="auth-primary"
            >
              {isSubmitting ? copy[mode].pending : copy[mode].action}
            </BrandButton>
          </form>
          {isAccess ? (
            <button
              type="button"
              className="auth-text-button"
              onClick={() => {
                setEmailStep(false);
                setErrors({});
                setFormError(null);
              }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Outras formas de acesso
            </button>
          ) : (
            <Link to="/login" className="auth-text-button">
              <ArrowLeft size={16} aria-hidden="true" />
              Voltar para o login
            </Link>
          )}
        </>
      )}
    </AuthLayout>
  );
}

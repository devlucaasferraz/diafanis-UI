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
import { SignupFlow } from './SignupFlow';
import { SocialLogin, type SocialProvider } from './SocialLogin';
import { loginSchema } from './validation';
import { requestEmailCode } from './api';
import type { LoginPayload } from './types';
import { VerifyLoginEmail } from './VerifyLoginEmail';

export type AuthMode = 'login' | 'signup';

export function AuthPage({ mode }: { mode: AuthMode }) {
  if (mode === 'signup') {
    return <SignupFlow />;
  }
  return <LoginFlow />;
}

function LoginFlow() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailStep, setEmailStep] = useState(false);
  const [provider, setProvider] = useState<SocialProvider | null>(null);
  const [pendingVerification, setPendingVerification] = useState<{ payload: LoginPayload; challengeId: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const result = loginSchema.safeParse(values);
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
      const user = await login({ email: result.data.email, password: result.data.password });
      form.reset();
      if (!user.is_admin && user.is_trial_expired) {
        void navigate({ to: '/planos' });
      } else {
        void navigate({ to: '/dashboard' });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'email_not_verified') {
          try {
            const challenge = await requestEmailCode(result.data.email);
            setPendingVerification({ payload: result.data, challengeId: challenge.challenge_id });
          } catch (sendError) {
            setFormError(sendError instanceof Error ? sendError.message : 'Não foi possível enviar o código.');
          }
          return;
        }
        const mappedFields: Record<string, string> = {};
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

  const accessSwitch = (
    <p className="auth-switch">
      Não tem uma conta? <Link to="/cadastro">Criar conta</Link>
    </p>
  );

  const chooseEmail = () => {
    setProvider(null);
    setEmailStep(true);
    setFormError(null);
    requestAnimationFrame(() => document.getElementById('auth-email')?.focus());
  };

  return (
    <AuthLayout headerAction={accessSwitch}>
      {pendingVerification ? <VerifyLoginEmail
        email={pendingVerification.payload.email}
        initialChallengeId={pendingVerification.challengeId}
        onBack={() => setPendingVerification(null)}
        onVerified={async () => {
          const user = await login(pendingVerification.payload);
          setPendingVerification(null);
          void navigate({ to: !user.is_admin && user.is_trial_expired ? '/planos' : '/dashboard' });
        }}
      /> : provider ? (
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
      ) : !emailStep ? (
        <div className="auth-welcome">
          <BrandMark className="auth-brand-prism auth-welcome-mark" />
          <h1>Boas-vindas ao Diafanís.</h1>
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
            <h1>Bom ter você de volta.</h1>
            <p>Entre na sua conta para continuar.</p>
          </header>
          <form ref={formRef} onSubmit={(e) => void submit(e)} noValidate className="auth-form">
            {formError && (
              <p role="alert" className="auth-form-alert">
                {formError}
              </p>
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
              autoComplete="current-password"
              placeholder="Sua senha"
              required
              error={errors.password}
            />
            <Link to="/esqueci-senha" className="auth-forgot">
              Esqueci minha senha
            </Link>
            <BrandButton
              shape="rectangular"
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="auth-primary"
            >
              {isSubmitting ? 'Entrando...' : 'Entrar'}
            </BrandButton>
          </form>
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
        </>
      )}
    </AuthLayout>
  );
}

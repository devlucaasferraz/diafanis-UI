import { useState, type FormEvent } from 'react';
import { BrandButton } from '@/features/ui/brand-button';
import { PinInput } from './PinInput';
import { confirmEmailCode, requestEmailCode } from './api';
import { pinSchema } from './validation';

export function VerifyLoginEmail({ email, initialChallengeId, onVerified, onBack }: {
  email: string;
  initialChallengeId: string;
  onVerified: () => Promise<void>;
  onBack: () => void;
}) {
  const [challengeId, setChallengeId] = useState(initialChallengeId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const result = pinSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!result.success) { setError(result.error.issues[0].message); return; }
    setBusy(true);
    setError('');
    try {
      await confirmEmailCode(challengeId, result.data.pin);
      await onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível confirmar o e-mail.');
    } finally { setBusy(false); }
  };
  const resend = async () => {
    if (busy) return;
    setBusy(true); setError(''); setResent(false);
    try {
      setChallengeId((await requestEmailCode(email)).challenge_id);
      setResent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível reenviar o código.');
    } finally { setBusy(false); }
  };
  return <div className="auth-recovery-pin">
    <header className="auth-heading"><h1>Confirme seu e-mail.</h1><p>Enviamos um código para {email}. Ele expira em 10 minutos.</p></header>
    <form onSubmit={submit} className="auth-form" noValidate>
      <PinInput error={error} />
      <BrandButton type="submit" disabled={busy} shape="rectangular" fullWidth className="auth-primary">Confirmar e entrar</BrandButton>
    </form>
    <button type="button" className="auth-text-button" disabled={busy} onClick={() => void resend()}>Reenviar código</button>
    {resent && <p role="status">Um novo código foi enviado.</p>}
    <button type="button" className="auth-text-button" disabled={busy} onClick={onBack}>Voltar ao login</button>
  </div>;
}

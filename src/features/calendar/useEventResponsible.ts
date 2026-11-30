import * as React from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchCollaborators } from '@/features/team/api';
export function useEventResponsible(
  id: string | null | undefined,
  open: boolean,
) {
  const { user } = useAuth();
  const [name, setName] = React.useState<string | null>(null);
  const [error, setError] = React.useState(false);
  React.useEffect(() => {
    if (!id || !open || id === user?.id) return;
    const controller = new AbortController();
    setName(null);
    setError(false);
    fetchCollaborators(undefined, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setName(items.find((item) => item.id === id)?.nome ?? null);
          setError(!items.some((item) => item.id === id));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [id, open, user?.id]);
  return user && id === user.id
    ? user.nome
    : (name ??
        (error ? 'Responsável indisponível' : 'Carregando responsável…'));
}

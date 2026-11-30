import * as React from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchNotifications, type Notification } from './api';
export function useNotifications(open: boolean) {
  const { user } = useAuth();
  const [items, setItems] = React.useState<Notification[]>([]);
  const [loading, setLoading] = React.useState(false),
    [error, setError] = React.useState('');
  React.useEffect(() => {
    if (!open || !user) return;
    const controller = new AbortController();
    setItems([]);
    setLoading(true);
    setError('');
    fetchNotifications(user.id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setItems(data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Não foi possível carregar as notificações.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, user?.id]);
  return { items, loading, error };
}

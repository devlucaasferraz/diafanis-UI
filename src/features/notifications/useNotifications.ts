import * as React from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  fetchNotifications,
  fetchTriageHelpAlerts,
  type Notification,
  type TriageHelpAlert,
} from './api';

export function useNotifications(open: boolean) {
  const { user } = useAuth();
  const [items, setItems] = React.useState<Notification[]>([]);
  const [triageAlerts, setTriageAlerts] = React.useState<TriageHelpAlert[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open || !user) return;
    const controller = new AbortController();
    setItems([]);
    setTriageAlerts([]);
    setLoading(true);
    setError('');

    Promise.allSettled([
      fetchNotifications(user.id, controller.signal),
      fetchTriageHelpAlerts(controller.signal),
    ])
      .then(([notifResult, triageResult]) => {
        if (controller.signal.aborted) return;
        if (notifResult.status === 'fulfilled') {
          setItems(notifResult.value);
        }
        if (triageResult.status === 'fulfilled') {
          setTriageAlerts(triageResult.value);
        }
        if (
          notifResult.status === 'rejected' &&
          triageResult.status === 'rejected'
        ) {
          const reason = notifResult.reason;
          setError(
            reason instanceof Error
              ? reason.message
              : 'Não foi possível carregar as notificações.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [open, user?.id]);

  return { items, triageAlerts, loading, error };
}

import * as React from 'react';
import { Link } from '@tanstack/react-router';
import { IoNotificationsOutline } from 'react-icons/io5';
import { Button } from '@/features/ui/button';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/features/ui/popover';
import { useNotifications } from '@/features/notifications/useNotifications';

export function NotificationMenu() {
  const [open, setOpen] = React.useState(false);
  const { items, triageAlerts, loading, error } = useNotifications(open);
  const hasAny = triageAlerts.length > 0 || items.length > 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notificações"
          className="prisma-notification-trigger"
        >
          <IoNotificationsOutline size={21} />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="prisma-theme prisma-menu prisma-notifications"
        align="end"
        sideOffset={16}
        aria-label="Notificações"
      >
        <h2>Notificações</h2>
        {loading ? (
          <p role="status">Carregando notificações…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : hasAny ? (
          <ul>
            {triageAlerts.map((alert) => (
              <li key={`triage-${alert.id}`}>
                <Link
                  to="/triage"
                  search={{ tab: 'triage', caseId: alert.id }}
                  className="prisma-notification-link"
                  onClick={() => setOpen(false)}
                >
                  <strong>{alert.clientName} precisa de ajuda</strong>
                  <p>{alert.message}</p>
                  <small className="prisma-notification-amber">
                    Abrir triagem e assumir atendimento
                  </small>
                </Link>
              </li>
            ))}
            {items.map((item) => (
              <li key={item.id}>
                <strong>{item.titulo}</strong>
                <p>{item.texto}</p>
                {!item.lida && <small>Não lida</small>}
              </li>
            ))}
          </ul>
        ) : (
          <p>Nenhuma notificação.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

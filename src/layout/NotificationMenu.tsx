import * as React from 'react';
import { IoNotificationsOutline } from 'react-icons/io5';
import { Button } from '@/features/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@/features/ui/popover';
import { useNotifications } from '@/features/notifications/useNotifications';
export function NotificationMenu() {
  const [open, setOpen] = React.useState(false);
  const { items, loading, error } = useNotifications(open);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notificações">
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
        ) : items.length ? (
          <ul>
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

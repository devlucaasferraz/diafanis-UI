import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/features/ui/dialog';
import { Button } from '@/features/ui/button';
import type { AgendaEvent } from '../calendar-api.types';
export function DeleteEventDialog({
  event,
  onDelete,
  onClose,
  onReturnFocus,
}: {
  event: AgendaEvent;
  onDelete: () => Promise<void>;
  onClose: () => void;
  onReturnFocus: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="prisma-theme agenda-delete-dialog"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <DialogTitle>Excluir evento?</DialogTitle>
        <DialogDescription>
          “{event.titulo}” será removido da agenda.
        </DialogDescription>
        {error && (
          <p role="alert" className="agenda-error">
            {error}
          </p>
        )}
        <div className="agenda-form-actions">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            className="agenda-confirm-delete"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError('');
              void onDelete()
                .then(onClose)
                .catch((reason) =>
                  setError(
                    reason instanceof Error
                      ? reason.message
                      : 'Não foi possível excluir o evento.',
                  ),
                )
                .finally(() => setBusy(false));
            }}
          >
            {busy ? 'Excluindo…' : 'Excluir evento'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

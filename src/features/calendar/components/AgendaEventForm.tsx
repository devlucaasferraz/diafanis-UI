import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/features/ui/dialog';
import { Input } from '@/features/ui/input';
import { Checkbox } from '@/features/ui/checkbox';
import { Button } from '@/features/ui/button';
import type { EventInput } from '../calendar-api.types';
import { dateKey } from '../calendar-dates';
import { EventTypePicker } from './EventTypePicker';
import type { ManualEventType } from '../event-types';
interface Props {
  date: Date;
  onClose: () => void;
  onSave: (event: EventInput) => Promise<void>;
}
export function AgendaEventForm({ date, onClose, onSave }: Props) {
  const [busy, setBusy] = React.useState(false),
    [error, setError] = React.useState(''),
    [allDay, setAllDay] = React.useState(false);
  const [eventType, setEventType] =
    React.useState<ManualEventType>('COMPROMISSO');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const start = new Date(
      `${data.get('startDate')}T${allDay ? '00:00' : data.get('startTime')}`,
    );
    const end = new Date(
      `${data.get('endDate')}T${allDay ? '23:59:59' : data.get('endTime')}`,
    );
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start
    ) {
      setError('O término deve ser posterior ao início.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onSave({
        titulo: String(data.get('title')).trim(),
        descricao: String(data.get('description')).trim(),
        tipo_evento: String(data.get('type')),
        data_inicio: start.toISOString(),
        data_fim: end.toISOString(),
        dia_inteiro: allDay,
      });
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Não foi possível salvar o evento.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="prisma-theme agenda-form"
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <DialogTitle>Novo evento</DialogTitle>
        <DialogDescription className="sr-only">
          Preencha os dados do compromisso.
        </DialogDescription>
        <form onSubmit={submit}>
          <label>
            Título
            <Input
              name="title"
              pattern=".*\S.*"
              required
              maxLength={200}
              autoFocus
            />
          </label>
          <div className="agenda-form-field">
            <label htmlFor="agenda-event-type">Tipo</label>
            <EventTypePicker
              id="agenda-event-type"
              value={eventType}
              onChange={setEventType}
              disabled={busy}
            />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="agenda-all-day"
              checked={allDay}
              onCheckedChange={(checked) => setAllDay(checked === true)}
            />
            <label htmlFor="agenda-all-day">Dia inteiro</label>
          </div>
          <div className="agenda-form-dates">
            <label>
              Início
              <Input
                name="startDate"
                type="date"
                defaultValue={dateKey(date)}
                required
              />
            </label>
            <label>
              Término
              <Input
                name="endDate"
                type="date"
                defaultValue={dateKey(date)}
                required
              />
            </label>
            {!allDay && (
              <>
                <label>
                  Horário de início
                  <Input
                    name="startTime"
                    type="time"
                    defaultValue="09:00"
                    required
                  />
                </label>
                <label>
                  Horário de término
                  <Input
                    name="endTime"
                    type="time"
                    defaultValue="10:00"
                    required
                  />
                </label>
              </>
            )}
          </div>
          <label>
            Descrição
            <Input name="description" maxLength={2000} />
          </label>
          {error && (
            <p role="alert" className="agenda-error">
              {error}
            </p>
          )}
          <div className="agenda-form-actions">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Salvando…' : 'Criar evento'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

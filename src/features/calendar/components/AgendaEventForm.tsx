import * as React from 'react';
import '../calendar.css';
import { isoDateToBrazilian } from '@/features/ui/brazilian-date-input';
import { EventTypeIcon } from './EventTypeIcon';
import { eventTypeLabel } from '../event-types';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/features/ui/dialog';
import { Input } from '@/features/ui/input';
import { Checkbox } from '@/features/ui/checkbox';
import { Button } from '@/features/ui/button';
import type { AgendaEvent, EventInput } from '../calendar-api.types';
import { eventFormValues } from '../event-form-values';
import { EventTypePicker } from './EventTypePicker';
import { EventType, isManualEventType, type ManualEventType } from '../event-types';
interface Props {
  date: Date;
  event?: AgendaEvent;
  initialValues?: EventInput;
  calculatedDeadline?: boolean;
  saveDisabled?: boolean;
  saveNotice?: React.ReactNode;
  onReturnFocus?: () => void;
  onClose: () => void;
  onSave: (event: EventInput) => Promise<void>;
}
export function AgendaEventForm({
  date,
  event: initialEvent,
  onClose,
  onSave,
  onReturnFocus,
  initialValues,
  calculatedDeadline = false,
  saveDisabled = false,
  saveNotice,
}: Props) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [allDay, setAllDay] = React.useState(
    calculatedDeadline || (initialEvent?.dia_inteiro ?? initialValues?.dia_inteiro ?? false),
  );
  const initialType = initialEvent?.tipo_evento ?? initialValues?.tipo_evento;
  const [eventType, setEventType] = React.useState<ManualEventType>(
    initialType && isManualEventType(initialType)
      ? initialType
      : EventType.COMPROMISSO,
  );
  const initial = eventFormValues(date, initialEvent ?? initialValues);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || saveDisabled) return;
    const data = new FormData(event.currentTarget);
    const start = new Date(
      `${calculatedDeadline ? initial.startDate : data.get('startDate')}T${allDay ? '00:00' : data.get('startTime')}`,
    );
    const end = new Date(
      `${calculatedDeadline ? initial.endDate : data.get('endDate')}T${allDay ? '23:59:59' : data.get('endTime')}`,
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
        tipo_evento: calculatedDeadline ? EventType.PRAZO_PROCESSUAL : eventType,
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
        onCloseAutoFocus={(event) => {
          if (onReturnFocus) {
            event.preventDefault();
            onReturnFocus();
          }
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <DialogTitle>
          {initialEvent ? 'Editar evento' : 'Novo evento'}
        </DialogTitle>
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
              minLength={calculatedDeadline ? 3 : undefined}
              defaultValue={initialEvent?.titulo ?? initialValues?.titulo}
              autoFocus
            />
          </label>
          <div className="agenda-form-field">
            <label htmlFor="agenda-event-type">Tipo</label>
            {calculatedDeadline ? (
              <div className="agenda-type-trigger agenda-fixed-type" id="agenda-event-type">
                <EventTypeIcon type={EventType.PRAZO_PROCESSUAL} />
                {eventTypeLabel(EventType.PRAZO_PROCESSUAL)}
              </div>
            ) : (
              <EventTypePicker
                id="agenda-event-type"
                value={eventType}
                onChange={setEventType}
                disabled={busy}
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="agenda-all-day"
              disabled={calculatedDeadline || busy}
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
                type={calculatedDeadline ? "text" : "date"}
                readOnly={calculatedDeadline}
                defaultValue={calculatedDeadline ? isoDateToBrazilian(initial.startDate) : initial.startDate}
                required
              />
            </label>
            <label>
              Término
              <Input
                name="endDate"
                type={calculatedDeadline ? "text" : "date"}
                readOnly={calculatedDeadline}
                defaultValue={calculatedDeadline ? isoDateToBrazilian(initial.endDate) : initial.endDate}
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
                    defaultValue={initial.startTime}
                    required
                  />
                </label>
                <label>
                  Horário de término
                  <Input
                    name="endTime"
                    type="time"
                    defaultValue={initial.endTime}
                    required
                  />
                </label>
              </>
            )}
          </div>
          <label>
            Descrição
            <Input
              name="description"
              maxLength={2000}
              defaultValue={initialEvent?.descricao ?? initialValues?.descricao ?? ''}
            />
          </label>
          {error && (
            <p role="alert" className="agenda-error">
              {error}
            </p>
          )}
          {saveNotice}
          <div className="agenda-form-actions">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || saveDisabled}>
              {busy
                ? 'Salvando…'
                : initialEvent
                  ? 'Salvar alterações'
                  : 'Criar evento'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

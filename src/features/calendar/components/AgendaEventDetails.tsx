import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  IoCloseOutline,
  IoCreateOutline,
  IoTrashOutline,
  IoCalendarOutline,
  IoBriefcaseOutline,
} from "react-icons/io5";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from "@/features/ui/popover";
import { Button } from "@/features/ui/button";
import { Avatar, AvatarFallback } from "@/features/ui/avatar";
import { useAuth } from "@/features/auth/AuthContext";
import { useEventResponsible } from "../useEventResponsible";
import { useCalendarActions } from "../CalendarActionsContext";
import { initials } from "@/shared/initials";
import type { AgendaEvent } from "../calendar-api.types";
import { eventTypeLabel } from "../event-types";
import { EventTypeIcon } from "./EventTypeIcon";
import { AgendaEventForm } from "./AgendaEventForm";
import { DeleteEventDialog } from "./DeleteEventDialog";
import { longDate, eventTime, dateKey } from "../calendar-dates";
export function AgendaEventDetails({
  event,
  children,
}: {
  event: AgendaEvent;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState(false),
    [deleting, setDeleting] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const actions = useCalendarActions();
  const { canDeleteRecords } = useAuth();
  const loadedResponsible = useEventResponsible(
    event.responsavel_nome ? undefined : event.responsavel,
    open,
  );
  const responsible = event.responsavel_nome || loadedResponsible;
  const start = new Date(event.data_inicio),
    end = new Date(event.data_fim);
  const displayEnd =
    event.dia_inteiro &&
    end > start &&
    end.getHours() === 0 &&
    end.getMinutes() === 0 &&
    end.getSeconds() === 0
      ? new Date(+end - 1)
      : end;
  const deadline = event.prazo_detalhes;
  const linked = Boolean(event.prazo_id);
  const canEdit = Boolean(actions && !linked && (event.pode_editar ?? true));
  const canDelete = Boolean(
    actions && !linked && canDeleteRecords && (event.pode_excluir ?? true),
  );
  const restoreFocus = () =>
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus();
      else
        document.querySelector<HTMLButtonElement>("[data-new-event]")?.focus();
    });
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild ref={trigger}>
          {children}
        </PopoverTrigger>
        <PopoverContent
          className="prisma-theme agenda-details"
          align="start"
          side="right"
          collisionPadding={16}
          aria-label={event.titulo}
          onCloseAutoFocus={(event) => {
            if (editing || deleting) event.preventDefault();
          }}
        >
          <div className="agenda-details-top">
            <span>{eventTypeLabel(event.tipo_evento)}</span>
            {deadline && (
              <span className="agenda-deadline-status">
                {deadline.status_label}
              </span>
            )}
            <PopoverClose asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar detalhes">
                <IoCloseOutline size={22} />
              </Button>
            </PopoverClose>
          </div>
          <div className="agenda-detail-title">
            <EventTypeIcon type={event.tipo_evento} size={24} />
            <h2>{event.titulo}</h2>
          </div>
          {event.cliente_nome && (
            <p className="agenda-detail-client">{event.cliente_nome}</p>
          )}
          <div className="agenda-details-date">
            <IoCalendarOutline aria-hidden="true" />
            <div>
              <p>
                {longDate(start)}
                {dateKey(start) !== dateKey(displayEnd) &&
                  ` – ${longDate(displayEnd)}`}
              </p>
              <p>{event.dia_inteiro ? "Dia todo" : eventTime(event)}</p>
            </div>
          </div>
          {event.processo_numero && (
            <div className="agenda-detail-process">
              <IoBriefcaseOutline aria-hidden="true" />
              <span>{event.processo_numero}</span>
            </div>
          )}
          {deadline && (
            <dl className="agenda-deadline-summary">
              <div>
                <dt>Comarca</dt>
                <dd>{deadline.comarca}</dd>
              </div>
              <div>
                <dt>Intimação</dt>
                <dd>
                  {deadline.data_intimacao.split("-").reverse().join("/")}
                </dd>
              </div>
              <div>
                <dt>Contagem</dt>
                <dd>
                  {deadline.quantidade_dias}{" "}
                  {deadline.tipo_contagem_label.toLocaleLowerCase("pt-BR")}
                </dd>
              </div>
            </dl>
          )}
          {event.descricao && (
            <p className="agenda-description">{event.descricao}</p>
          )}
          {event.responsavel && (
            <div className="agenda-responsible">
              <Avatar className="h-7 w-7">
                <AvatarFallback>{initials(responsible)}</AvatarFallback>
              </Avatar>
              <span>{responsible}</span>
            </div>
          )}
          {linked ? (
            <div className="agenda-card-actions">
              <span>Gerenciado em Prazos</span>
              <Button asChild variant="outline" size="sm">
                <Link to="/deadlines">Abrir em Prazos</Link>
              </Button>
            </div>
          ) : (
            actions && (
              <div className="agenda-card-actions">
                <Button
                  variant="secondary"
                  className="agenda-edit-event"
                  size="sm"
                  disabled={!canEdit}
                  onClick={() => {
                    setOpen(false);
                    setEditing(true);
                  }}
                >
                  <IoCreateOutline aria-hidden="true" />
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!canDelete}
                  title={
                    canDelete
                      ? "Excluir evento"
                      : "Seu perfil não permite excluir este evento"
                  }
                  onClick={() => {
                    setOpen(false);
                    setDeleting(true);
                  }}
                >
                  <IoTrashOutline aria-hidden="true" />
                  Excluir
                </Button>
              </div>
            )
          )}
        </PopoverContent>
      </Popover>
      {editing && actions && (
        <AgendaEventForm
          date={start}
          event={event}
          onClose={() => setEditing(false)}
          onSave={(input) => actions.update(event.id, input)}
          onReturnFocus={restoreFocus}
        />
      )}
      {deleting && actions && (
        <DeleteEventDialog
          event={event}
          onClose={() => setDeleting(false)}
          onDelete={() => actions.remove(event.id)}
          onReturnFocus={restoreFocus}
        />
      )}
    </>
  );
}

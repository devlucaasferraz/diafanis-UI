import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { IoCalendarOutline, IoCheckmarkOutline } from "react-icons/io5";
import { AgendaEventForm } from "@/features/calendar/components/AgendaEventForm";
import { EventType } from "@/features/calendar/event-types";
import type { EventInput } from "@/features/calendar/calendar-api.types";
import {
  saveDeadline,
  UnconfirmedDeadlineError,
  type Calculation,
  type SavedDeadline,
} from "./api";
import { formatDeadlineDate } from "./deadline-days";

export function DeadlineSaveAction({
  calculation,
}: {
  calculation: Calculation;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [saved, setSaved] = useState<SavedDeadline | null>(null);
  const dueDate = new Date(`${calculation.result.data_vencimento}T12:00:00`);
  async function submit(event: EventInput) {
    if (saved || uncertain) return;
    try {
      setSaved(await saveDeadline(calculation, event.titulo, event.descricao ?? ""));
    } catch (reason) {
      setUncertain(reason instanceof UnconfirmedDeadlineError);
      throw reason;
    }
  }
  if (saved)
    return (
      <div className="deadline-saved" role="status">
        <IoCheckmarkOutline size={22} aria-hidden="true" />
        <div>
          <strong>Prazo salvo no calendário</strong>
          <p>{formatDeadlineDate(saved.data_vencimento, true)}</p>
          {saved.data_vencimento !== calculation.result.data_vencimento && (
            <p>A data foi recalculada pelo servidor ao salvar.</p>
          )}
          <Link to="/calendar">Abrir calendário</Link>
        </div>
      </div>
    );
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="deadline-primary deadline-add"
        onClick={() => setOpen(true)}
      >
        <IoCalendarOutline size={18} aria-hidden="true" />
        Adicionar ao calendário
      </button>
      {open && (
        <AgendaEventForm
          date={dueDate}
          calculatedDeadline
          initialValues={{
            titulo: "Prazo processual",
            descricao: "",
            tipo_evento: EventType.PRAZO_PROCESSUAL,
            dia_inteiro: true,
            data_inicio: dueDate.toISOString(),
            data_fim: dueDate.toISOString(),
          }}
          onReturnFocus={() => trigger.current?.focus()}
          onClose={() => setOpen(false)}
          onSave={submit}
          saveDisabled={uncertain}
          saveNotice={uncertain
            ? <Link to="/calendar">Conferir calendário</Link>
            : undefined}
        />
      )}
    </>
  );
}

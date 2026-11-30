import { useEffect, useState } from "react";
import { IoCalendarOutline } from "react-icons/io5";
import type { Calculation } from "./api";
import { deadlineDays, formatDeadlineDate } from "./deadline-days";

export function DeadlineMemory({ calculation }: { calculation: Calculation }) {
  const days = deadlineDays(calculation);
  const [open, setOpen] = useState(
    () => window.matchMedia("(min-width: 761px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(min-width: 761px)");
    const update = () => setOpen(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <details
      className="deadline-memory"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <IoCalendarOutline size={17} aria-hidden="true" />
        Como o prazo é contado
      </summary>
      <ol>
        {days.map((day) => (
          <li key={day.date} className={day.count ? "included" : "excluded"}>
            <time dateTime={day.date}>{formatDeadlineDate(day.date)}</time>
            <span>
              {day.label}
              {day.reason && day.reason !== day.label ? ` · ${day.reason}` : ""}
            </span>
            <strong>{day.count ? `${day.count}º` : "—"}</strong>
          </li>
        ))}
      </ol>
      <p>
        <strong>
          {calculation.input.quantidade_dias}{" "}
          {calculation.input.tipo_contagem === "DIAS_UTEIS"
            ? "dias úteis"
            : "dias corridos"}
        </strong>{" "}
        em {days.length} dias no intervalo.
      </p>
    </details>
  );
}

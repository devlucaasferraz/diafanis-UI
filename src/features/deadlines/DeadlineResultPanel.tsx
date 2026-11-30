import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  IoCalendarOutline,
  IoCheckmarkOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
} from "react-icons/io5";
import type { Calculation } from "./api";
import { DeadlineSaveAction } from "./DeadlineSaveAction";
import {
  deadlineDays,
  formatDeadlineDate,
  formatDeadlineWeekday,
  deadlineMonthRange,
} from "./deadline-days";

export function DeadlineResultPanel({
  calculation,
}: {
  calculation: Calculation;
}) {
  const { result, court } = calculation;
  const days = useMemo(() => deadlineDays(calculation), [calculation]);
  const strip = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({
    overflow: false,
    back: false,
    next: false,
  });
  function updateScroll() {
    const node = strip.current;
    if (!node) return;
    setScroll({
      overflow: node.scrollWidth > node.clientWidth + 1,
      back: node.scrollLeft > 1,
      next: node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
    });
  }
  useEffect(() => {
    updateScroll();
    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(updateScroll)
      : null;
    if (strip.current) observer?.observe(strip.current);
    window.addEventListener("resize", updateScroll);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateScroll);
    };
  }, [days]);
  function moveDays(direction: number) {
    const node = strip.current;
    node?.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <section
      className="deadline-result-panel"
      aria-label="Resultado da simulação"
    >
      <div className="deadline-result-heading">
        <h2 className="deadline-month-heading">
          {deadlineMonthRange(calculation)}
        </h2>
        {scroll.overflow && (
          <div className="deadline-strip-controls">
            <button
              type="button"
              aria-label="Ver dias anteriores"
              disabled={!scroll.back}
              onClick={() => moveDays(-1)}
            >
              <IoChevronBackOutline />
            </button>
            <button
              type="button"
              aria-label="Ver próximos dias"
              disabled={!scroll.next}
              onClick={() => moveDays(1)}
            >
              <IoChevronForwardOutline />
            </button>
          </div>
        )}
      </div>
      <div
        ref={strip}
        onScroll={updateScroll}
        className="deadline-day-strip"
        tabIndex={0}
        role="region"
        aria-label="Dias do intervalo, role para consultar"
      >
        {days.map((day, index) => (
          <div
            key={day.date}
            style={
              { "--day-delay": `${Math.min(index, 9) * 35}ms` } as CSSProperties
            }
            className={`deadline-day${day.count ? " counted" : " excluded"}${day.date === result.data_vencimento ? " due" : ""}${day.reason && day.reason !== "Fim de semana" ? " local-day" : ""}`}
            title={`${formatDeadlineDate(day.date)} · ${day.label}${day.reason && day.reason !== day.label ? ` · ${day.reason}` : ""}`}
          >
            <span>{formatDeadlineWeekday(day.date)}</span>
            <strong>{day.date.slice(-2)}</strong>
            <span>
              {day.count ? (
                <IoCheckmarkOutline aria-label={`${day.count}º dia`} />
              ) : (
                "—"
              )}
            </span>
          </div>
        ))}
      </div>
      {result.memoria_calculo.feriados_considerados.length > 0 && (
        <div className="deadline-exceptions">
          <ul>
            {result.memoria_calculo.feriados_considerados.map((day, index) => (
              <li key={`${day.data}-${index}`}>
                <IoCalendarOutline size={18} aria-hidden="true" />
                <div>
                  <strong>
                    {formatDeadlineDate(day.data)} · {day.motivo}
                  </strong>
                  <span>
                    {calculation.input.tipo_contagem === "DIAS_UTEIS"
                      ? "Dia não contado"
                      : "Ocorrência no intervalo"}{" "}
                    em {court.nome}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="deadline-due-date" aria-live="polite">
        <span>Vencimento em {court.nome}</span>
        <strong>{formatDeadlineDate(result.data_vencimento, true)}</strong>
      </div>
      <DeadlineSaveAction calculation={calculation} />
    </section>
  );
}

import {
  BrazilianDateInput,
  brazilianDateToIso,
} from "@/features/ui/brazilian-date-input";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  IoCalculatorOutline,
  IoCalendarOutline,
  IoChevronDownOutline,
} from "react-icons/io5";
import {
  fetchCourts,
  simulateDeadline,
  deadlineInputSchema,
  type Court,
  type Calculation,
  type DeadlineInput,
} from "./api";
import { DeadlineResultPanel } from "./DeadlineResultPanel";
import { DeadlineMemory } from "./DeadlineMemory";

export default function DeadlineCalculator() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtId, setCourtId] = useState("");
  const [loadingCourts, setLoadingCourts] = useState(true);
  const [courtError, setCourtError] = useState("");
  const [reload, setReload] = useState(0);
  const [date, setDate] = useState("");
  const [days, setDays] = useState("5");
  const [mode, setMode] =
    useState<DeadlineInput["tipo_contagem"]>("DIAS_UTEIS");
  const [calculation, setCalculation] = useState<Calculation | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const generation = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoadingCourts(true);
    setCourtError("");
    fetchCourts(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setCourts(data);
        // Never map a landing label to a hardcoded ID or select a jurisdiction silently.
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setCourtError(
            reason instanceof Error
              ? reason.message
              : "Não foi possível carregar as comarcas.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCourts(false);
      });
    return () => controller.abort();
  }, [reload]);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  function invalidate() {
    generation.current++;
    request.current?.abort();
    setBusy(false);
    setCalculation(null);
    setError("");
  }
  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const court = courts.find((item) => item.id === courtId);
    const parsed = deadlineInputSchema.safeParse({
      comarca: courtId,
      data_intimacao: brazilianDateToIso(date) ?? "",
      quantidade_dias: Number(days),
      tipo_contagem: mode,
    });
    if (!court || !parsed.success) {
      setError(
        "Selecione a comarca, informe uma data válida e um prazo inteiro de 1 a 366 dias.",
      );
      return;
    }
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    const version = ++generation.current;
    setBusy(true);
    setError("");
    setCalculation(null);
    try {
      const result = await simulateDeadline(parsed.data, controller.signal);
      if (version === generation.current && !controller.signal.aborted)
        setCalculation({ input: parsed.data, court, result });
    } catch (reason) {
      if (version === generation.current && !controller.signal.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível calcular o prazo.",
        );
    } finally {
      if (version === generation.current) setBusy(false);
    }
  }
  return (
    <div className="deadline-workspace">
      <section className="deadline-form-panel" aria-label="Dados do prazo">
        <form onSubmit={calculate} noValidate>
          <label htmlFor="deadline-court">Comarca</label>
          <div className="deadline-select">
            <select
              id="deadline-court"
              value={courtId}
              disabled={loadingCourts || !!courtError}
              onChange={(event) => {
                invalidate();
                setCourtId(event.target.value);
              }}
            >
              <option value="">
                {loadingCourts ? "Carregando comarcas…" : "Selecione a comarca"}
              </option>
              {["TJPE", "TJBA"].map((tribunal) => (
                <optgroup key={tribunal} label={tribunal}>
                  {courts
                    .filter(
                      (court) => court.tribunal.toUpperCase() === tribunal,
                    )
                    .map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.nome} · {court.uf}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <IoChevronDownOutline size={16} aria-hidden="true" />
          </div>
          {courtError ? (
            <div role="alert" className="deadline-error">
              <p>{courtError}</p>
              <button
                type="button"
                onClick={() => setReload((value) => value + 1)}
              >
                Tentar novamente
              </button>
            </div>
          ) : !loadingCourts && courts.length === 0 ? (
            <p role="status">
              Nenhuma comarca do TJPE ou TJBA está cadastrada. Solicite o
              cadastro ao administrador.
            </p>
          ) : null}
          <div className="deadline-fields">
            <div>
              <label
                htmlFor="deadline-date"
                title="Informe a data de intimação já conferida, que pode diferir da disponibilização no diário."
              >
                Data de início
              </label>
              <BrazilianDateInput
                id="deadline-date"
                value={date}
                onChange={(value) => {
                  invalidate();
                  setDate(value);
                }}
              />
            </div>
            <div>
              <label htmlFor="deadline-days">Prazo</label>
              <div className="deadline-duration">
                <input
                  aria-label="Prazo em dias"
                  id="deadline-days"
                  type="number"
                  min={1}
                  max={366}
                  step={1}
                  inputMode="numeric"
                  value={days}
                  onChange={(event) => {
                    invalidate();
                    setDays(event.target.value);
                  }}
                />
                <select
                  aria-label="Tipo de contagem"
                  value={mode}
                  onChange={(event) => {
                    invalidate();
                    setMode(
                      event.target.value as DeadlineInput["tipo_contagem"],
                    );
                  }}
                >
                  <option value="DIAS_UTEIS">dias úteis</option>
                  <option value="DIAS_CORRIDOS">dias corridos</option>
                </select>
                <IoChevronDownOutline size={16} aria-hidden="true" />
              </div>
            </div>
          </div>
          {error && (
            <p role="alert" className="deadline-error">
              {error}
            </p>
          )}
          <button
            className="deadline-primary"
            disabled={busy || loadingCourts || !!courtError || !courts.length}
          >
            <IoCalculatorOutline
              size={18}
              aria-hidden="true"
              className={busy ? "deadline-calculating" : undefined}
            />
            {busy ? "Calculando…" : "Calcular prazo"}
          </button>
        </form>
        {calculation && (
          <DeadlineMemory key={generation.current} calculation={calculation} />
        )}
        <details className="deadline-about">
          <summary>Sobre o calendário</summary>
          <p>
            A contagem considera os feriados e suspensões cadastrados para a
            comarca selecionada.
          </p>
        </details>
      </section>
      {calculation ? (
        <DeadlineResultPanel
          key={generation.current}
          calculation={calculation}
        />
      ) : (
        <section
          className={`deadline-empty${busy ? " is-loading" : ""}`}
          aria-live="polite"
          aria-busy={busy}
        >
          <IoCalendarOutline size={44} aria-hidden="true" />
          <p>{busy ? "Calculando prazo…" : "O vencimento aparece aqui."}</p>
          {busy && (
            <div className="deadline-loading-days" aria-hidden="true">
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

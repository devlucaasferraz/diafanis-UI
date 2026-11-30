import type { Calculation } from "./api";

const shortDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});
const longDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  timeZone: "UTC",
});

export function formatDeadlineDate(value: string, long = false) {
  return (long ? longDateFormatter : shortDateFormatter).format(
    new Date(`${value}T12:00:00Z`),
  );
}

export function formatDeadlineWeekday(value: string) {
  return weekdayFormatter.format(new Date(`${value}T12:00:00Z`));
}

// Presentation of the current server contract; never used to choose the due date.
export function deadlineDays({ input, result }: Calculation) {
  const holidays = new Map(
    result.memoria_calculo.feriados_considerados.map((day) => [
      day.data,
      day.motivo,
    ]),
  );
  const cursor = new Date(`${input.data_intimacao}T12:00:00Z`);
  const target = new Date(`${result.data_inicio_contagem}T12:00:00Z`);
  target.setUTCDate(target.getUTCDate() + input.quantidade_dias - 1);
  let count = 0;
  const days: Array<{
    date: string;
    label: string;
    count: number | null;
    reason: string | null;
  }> = [];
  cursor.setUTCDate(cursor.getUTCDate() + 1);
  while (
    cursor.toISOString().slice(0, 10) <= result.data_vencimento &&
    days.length < 5000
  ) {
    const date = cursor.toISOString().slice(0, 10);
    const weekend = cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6;
    const reason = holidays.get(date) ?? (weekend ? "Fim de semana" : null);
    const included =
      date >= result.data_inicio_contagem &&
      (input.tipo_contagem === "DIAS_UTEIS" ? !reason : cursor <= target);
    if (included) count++;
    days.push({
      date,
      label: included
        ? reason
          ? "Dia corrido"
          : "Dia contado"
        : date > target.toISOString().slice(0, 10) &&
            input.tipo_contagem === "DIAS_CORRIDOS"
          ? "Prorrogação"
          : (reason ?? "Antes do início"),
      count: included ? count : null,
      reason,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function deadlineMonthRange({ input, result }: Calculation) {
  const month = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    timeZone: "UTC",
  });
  const start = new Date(`${input.data_intimacao}T12:00:00Z`);
  const end = new Date(`${result.data_vencimento}T12:00:00Z`);
  const capitalize = (text: string) =>
    text.charAt(0).toUpperCase() + text.slice(1);
  if (start.getUTCFullYear() !== end.getUTCFullYear())
    return `${capitalize(month.format(start))} ${start.getUTCFullYear()} / ${capitalize(month.format(end))} ${end.getUTCFullYear()}`;
  if (start.getUTCMonth() === end.getUTCMonth())
    return `${capitalize(month.format(end))} ${end.getUTCFullYear()}`;
  return `${capitalize(month.format(start))} / ${capitalize(month.format(end))} ${end.getUTCFullYear()}`;
}

import { IoCalendarOutline } from "react-icons/io5";
import "./brazilian-date-input.css";

export function brazilianDateToIso(value: string): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const [day, month, year] = value.split("/");
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === iso
    ? iso
    : null;
}

export function isoDateToBrazilian(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-");
  const display = `${day}/${month}/${year}`;
  return brazilianDateToIso(display) ? display : "";
}

export function maskBrazilianDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return isoDateToBrazilian(value);
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join("/");
}

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
}
export function BrazilianDateInput({ id, value, onChange }: Props) {
  const iso = brazilianDateToIso(value);
  return (
    <div className="brazilian-date-field">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        value={value}
        aria-invalid={value.length === 10 && !iso ? true : undefined}
        onChange={(event) => onChange(maskBrazilianDate(event.target.value))}
      />
      <IoCalendarOutline size={18} aria-hidden="true" />
      <input
        className="brazilian-date-picker"
        type="date"
        lang="pt-BR"
        aria-label="Selecionar data no calendário"
        value={iso ?? ""}
        onChange={(event) => onChange(isoDateToBrazilian(event.target.value))}
      />
    </div>
  );
}

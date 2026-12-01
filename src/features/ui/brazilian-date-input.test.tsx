import { useState } from "react";
import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  BrazilianDateInput,
  brazilianDateToIso,
  isoDateToBrazilian,
} from "./brazilian-date-input";
function Field() {
  const [value, setValue] = useState("");
  return (
    <>
      <label htmlFor="date">Data de início</label>
      <BrazilianDateInput id="date" value={value} onChange={setValue} />
    </>
  );
}
describe("Data brasileira", () => {
  it("interpreta 12/02 como 12 de fevereiro", () => {
    expect(brazilianDateToIso("12/02/2026")).toBe("2026-02-12");
  });
  it.each(["31/02/2026", "29/02/2026", "12/31/2026", "1/2/2026", ""])(
    "rejeita data inválida %s",
    (value) => {
      expect(brazilianDateToIso(value)).toBeNull();
    },
  );
  it("aceita ano bissexto", () => {
    expect(brazilianDateToIso("29/02/2028")).toBe("2028-02-29");
  });
  it("mascara a digitação em dd/mm/aaaa", () => {
    render(<Field />);
    fireEvent.change(screen.getByLabelText("Data de início"), {
      target: { value: "02122026" },
    });
    expect(screen.getByLabelText("Data de início")).toHaveValue("02/12/2026");
    expect(screen.getByLabelText("Selecionar data no calendário")).toHaveValue(
      "2026-12-02",
    );
  });
  it("mantém o formato brasileiro ao escolher pelo calendário nativo", () => {
    render(<Field />);
    fireEvent.change(screen.getByLabelText("Selecionar data no calendário"), {
      target: { value: "2026-12-02" },
    });
    expect(screen.getByLabelText("Data de início")).toHaveValue("02/12/2026");
    expect(isoDateToBrazilian("2026-12-02")).toBe("02/12/2026");
  });
});

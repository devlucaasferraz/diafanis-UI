import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DeadlineCalculator from "./DeadlineCalculator";
import { DeadlineResultPanel } from "./DeadlineResultPanel";
import * as api from "./api";
import type { Calculation, Court, DeadlineResult } from "./api";
import { deadlineDays } from "./deadline-days";

vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof api>()),
  fetchCourts: vi.fn(),
  simulateDeadline: vi.fn(),
  saveDeadline: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));
const court: Court = {
  id: "00000000-0000-4000-8000-000000000001",
  nome: "Petrolina",
  uf: "PE",
  tribunal: "TJPE",
  ativo: true,
};
const result: DeadlineResult = {
  data_inicio_contagem: "2026-11-25",
  data_vencimento: "2026-12-02",
  memoria_calculo: {
    comarca: "Petrolina/PE",
    tipo_contagem: "DIAS_UTEIS",
    quantidade_dias: 5,
    data_intimacao: "2026-11-24",
    feriados_considerados: [
      { data: "2026-11-27", motivo: "Suspensão de teste" },
    ],
  },
};
const calculation: Calculation = {
  court,
  result,
  input: {
    comarca: court.id,
    data_intimacao: "2026-11-24",
    quantidade_dias: 5,
    tipo_contagem: "DIAS_UTEIS",
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchCourts).mockResolvedValue([court]);
  vi.mocked(api.simulateDeadline).mockResolvedValue(result);
});
async function fillAndCalculate() {
  await screen.findByRole("option", { name: /Petrolina/ });
  fireEvent.change(screen.getByLabelText("Comarca"), {
    target: { value: court.id },
  });
  fireEvent.change(screen.getByLabelText("Data de início"), {
    target: { value: "24/11/2026" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Calcular prazo" }));
}

describe("Calculadora operacional", () => {
  it("usa IDs reais e a simulação HTTP, sem calcular um vencimento local", async () => {
    render(<DeadlineCalculator />);
    await fillAndCalculate();
    expect(
      await screen.findByText("2 de dezembro de 2026"),
    ).toBeInTheDocument();
    expect(api.simulateDeadline).toHaveBeenCalledWith(
      calculation.input,
      expect.any(AbortSignal),
    );
    expect(
      screen.getByText(
        /A contagem considera os feriados e suspensões cadastrados/,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Suspensão de teste/).length).toBeGreaterThan(0);
    expect(localStorage.getItem("diafanis_calendar_events")).toBeNull();
  });
  it("invalida o resultado quando os dados mudam", async () => {
    render(<DeadlineCalculator />);
    await fillAndCalculate();
    await screen.findByText("2 de dezembro de 2026");
    fireEvent.change(screen.getByLabelText("Prazo em dias"), {
      target: { value: "15" },
    });
    expect(screen.queryByText("2 de dezembro de 2026")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Adicionar ao calendário" }),
    ).not.toBeInTheDocument();
  });
  it("ignora uma resposta anterior mesmo que o transporte não respeite abort", async () => {
    let complete!: (value: DeadlineResult) => void;
    vi.mocked(api.simulateDeadline).mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    render(<DeadlineCalculator />);
    await fillAndCalculate();
    fireEvent.change(screen.getByLabelText("Prazo em dias"), {
      target: { value: "15" },
    });
    complete(result);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Calcular prazo" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByText("2 de dezembro de 2026")).not.toBeInTheDocument();
  });
  it("preserva erro de permissão sem substituir por cálculo simplificado", async () => {
    vi.mocked(api.simulateDeadline).mockRejectedValue(
      new Error("Escopo de escrita necessário."),
    );
    render(<DeadlineCalculator />);
    await fillAndCalculate();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escopo de escrita necessário.",
    );
    expect(
      screen.queryByRole("button", { name: "Adicionar ao calendário" }),
    ).not.toBeInTheDocument();
  });
  it("permite repetir a consulta de comarcas após falha", async () => {
    vi.mocked(api.fetchCourts).mockRejectedValueOnce(
      new Error("Calendários indisponíveis."),
    );
    render(<DeadlineCalculator />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Calendários indisponíveis.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByRole("option", { name: /Petrolina/ }),
    ).toBeInTheDocument();
  });
  it("mostra vazio real sem inventar comarcas", async () => {
    vi.mocked(api.fetchCourts).mockResolvedValue([]);
    render(<DeadlineCalculator />);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Nenhuma comarca",
    );
    expect(
      screen.getByRole("button", { name: "Calcular prazo" }),
    ).toBeDisabled();
  });
  it("rejeita prazo fracionário antes do HTTP", async () => {
    render(<DeadlineCalculator />);
    await screen.findByRole("option", { name: /Petrolina/ });
    fireEvent.change(screen.getByLabelText("Prazo em dias"), {
      target: { value: "1.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Calcular prazo" }));
    expect(screen.getByRole("alert")).toHaveTextContent("prazo inteiro");
    expect(api.simulateDeadline).not.toHaveBeenCalled();
  });
});

describe("Memória e persistência", () => {
  it("representa suspensão e fim de semana sem mudar o vencimento do servidor", () => {
    const days = deadlineDays(calculation);
    expect(days.filter((day) => day.count !== null)).toHaveLength(5);
    expect(days.find((day) => day.date === "2026-11-27")?.reason).toBe(
      "Suspensão de teste",
    );
    expect(days.find((day) => day.date === "2026-11-28")?.count).toBeNull();
    expect(days[days.length - 1]?.date).toBe(result.data_vencimento);
  });
  it("permite navegar por todos os dias quando a faixa excede a largura", () => {
    render(<DeadlineResultPanel calculation={calculation} />);
    const strip = screen.getByRole("region", { name: "Dias do intervalo, role para consultar" });
    const scrollBy = vi.fn();
    Object.defineProperties(strip, { clientWidth: { value: 300 }, scrollWidth: { value: 1200 }, scrollBy: { value: scrollBy } });
    fireEvent(window, new Event("resize"));
    expect(screen.getByRole("button", { name: "Ver dias anteriores" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Ver próximos dias" }));
    expect(scrollBy).toHaveBeenCalledWith({ left: 240, behavior: "smooth" });
    strip.scrollLeft = 900;
    fireEvent.scroll(strip);
    expect(screen.getByRole("button", { name: "Ver próximos dias" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Ver dias anteriores" })).toBeEnabled();
    expect(strip.lastElementChild).toHaveClass("due");
  });
  it("dias corridos contam fim de semana e distinguem prorrogação", () => {
    const days = deadlineDays({
      ...calculation,
      input: {
        ...calculation.input,
        data_intimacao: "2026-11-26",
        quantidade_dias: 3,
        tipo_contagem: "DIAS_CORRIDOS",
      },
      result: {
        ...result,
        data_inicio_contagem: "2026-11-27",
        data_vencimento: "2026-11-30",
        memoria_calculo: {
          ...result.memoria_calculo,
          feriados_considerados: [],
        },
      },
    });
    expect(days.map((day) => day.count)).toEqual([1, 2, 3, null]);
    expect(days[3].label).toBe("Prorrogação");
  });
  it("abre o formulário da agenda com vencimento preenchido e mantém a descrição", async () => {
    vi.mocked(api.saveDeadline).mockResolvedValue({ id: court.id, evento: court.id, data_vencimento: result.data_vencimento });
    render(<DeadlineResultPanel calculation={calculation} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar ao calendário" }));
    expect(screen.getByRole("heading", { name: "Novo evento" })).toBeInTheDocument();
    expect(screen.getByLabelText("Início")).toHaveValue("02/12/2026");
    expect(screen.getByLabelText("Término")).toHaveValue("02/12/2026");
    expect(screen.getByLabelText("Início")).toHaveAttribute("readonly");
    expect(screen.getByRole("checkbox", { name: "Dia inteiro" })).toBeChecked();
    expect(screen.queryByLabelText("Horário de início")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Contestação" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Protocolar a peça" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar evento" }));
    await screen.findByRole("status");
    expect(api.saveDeadline).toHaveBeenCalledWith(calculation, "Contestação", "Protocolar a peça");
  });
  it("salva pela API e só confirma depois de receber prazo e evento", async () => {
    vi.mocked(api.saveDeadline).mockResolvedValue({
      id: court.id,
      evento: court.id,
      data_vencimento: "2026-12-03",
    });
    render(<DeadlineResultPanel calculation={calculation} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar ao calendário" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Criar evento" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Prazo salvo no calendário",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "3 de dezembro de 2026",
    );
    expect(api.saveDeadline).toHaveBeenCalledWith(
      calculation,
      "Prazo processual",
      "",
    );
  });
  it("preserva título e mostra falha sem anunciar sucesso", async () => {
    vi.mocked(api.saveDeadline).mockRejectedValue(new Error("Sem permissão."));
    render(<DeadlineResultPanel calculation={calculation} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar ao calendário" }),
    );
    fireEvent.change(screen.getByLabelText("Título"), {
      target: { value: "Contestação" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar evento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sem permissão.",
    );
    expect(screen.getByLabelText("Título")).toHaveValue("Contestação");
    expect(
      screen.queryByText("Prazo salvo no calendário"),
    ).not.toBeInTheDocument();
  });
  it("não repete confirmação quando a resposta é incerta", async () => {
    vi.mocked(api.saveDeadline).mockRejectedValue(
      new api.UnconfirmedDeadlineError("Confira a agenda."),
    );
    render(<DeadlineResultPanel calculation={calculation} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar ao calendário" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Criar evento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Confira a agenda.",
    );
    expect(
      screen.getByRole("button", { name: "Criar evento" }),
    ).toBeDisabled();
  });
});

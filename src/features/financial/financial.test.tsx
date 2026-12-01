import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FinancialContainer } from './FinancialContainer';
import * as api from './api';
import { PaymentMethod } from './payment-method.enum';
import type { Invoice } from './types';
import {
  calculateSummary,
  calculateBalance,
  formatDocument,
  decimalFromBR,
  effectiveStatus,
  mapFaturaFromAPI,
  monthLabel,
  normalizeStatus,
  periodInvoices,
  shiftMonth,
  todayCivil,
} from './utils';
vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ canDeleteRecords: true }),
}));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof api>()),
  listarFaturas: vi.fn(),
  listarClientes: vi.fn(),
  listarProcessos: vi.fn(),
  atualizarFatura: vi.fn(),
  criarFatura: vi.fn(),
  deletarFatura: vi.fn(),
  obterFaturaPorId: vi.fn(),
  gerarRelatorio: vi.fn(),
}));
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const pending: Invoice = {
  id: id(1),
  cliente: id(10),
  clienteNome: 'Maria Oliveira',
  processo: null,
  descricao: 'Honorários contratuais',
  valor: 200.2,
  tipo: 'CONTRATUAL',
  status: 'PENDENTE',
  data_vencimento: '2026-12-10',
  data_pagamento: null,
  forma_pagamento: null,
};
const paid: Invoice = {
  ...pending,
  id: id(2),
  descricao: 'Recebimento anterior',
  valor: 100.1,
  status: 'PAGO',
  data_vencimento: '2026-11-20',
  data_pagamento: '2026-12-01',
  forma_pagamento: PaymentMethod.PIX,
};
const expense: Invoice = {
  ...pending,
  id: id(3),
  descricao: 'Custas judiciais',
  valor: 500,
  tipo: 'DESPESA',
};
const overdue: Invoice = {
  ...pending,
  id: id(4),
  descricao: 'Honorário de novembro',
  valor: 300,
  data_vencimento: '2026-11-20',
};
const cancelled: Invoice = {
  ...pending,
  id: id(5),
  descricao: 'Cobrança cancelada',
  valor: 999,
  status: 'CANCELADO',
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T15:00:00Z'));
  vi.clearAllMocks();
  vi.mocked(api.listarFaturas).mockResolvedValue([
    pending,
    paid,
    expense,
    overdue,
    cancelled,
  ]);
  vi.mocked(api.listarClientes).mockResolvedValue([
    { id: id(10), nome: 'Maria Oliveira' },
  ]);
  vi.mocked(api.listarProcessos).mockResolvedValue([
    {
      id: id(20),
      numero_processo: '0001234-00.2026.8.17.0001',
      cliente: id(10),
    },
  ]);
});
afterEach(() => vi.useRealTimers());
async function ready() {
  fireEvent.click(screen.getByRole('button', { name: 'Recebimentos' }));
  await screen.findByRole('button', {
    name: 'Abrir cobrança: Honorários contratuais',
  });
}
async function openPending() {
  await ready();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Abrir cobrança: Honorários contratuais',
    }),
  );
}
function fillPayment() {
  fireEvent.change(screen.getByLabelText('Recebido em'), {
    target: { value: '02/12/2026' },
  });
  fireEvent.change(screen.getByLabelText('Forma de pagamento'), {
    target: { value: 'PIX' },
  });
}

describe('Períodos e valores reais', () => {
  it('separa entradas e saídas e usa pagamento para liquidadas e vencimento para abertas', () => {
    expect(
      periodInvoices([pending, paid, expense, overdue], 'income', '2026-12'),
    ).toEqual([pending, paid]);
    expect(
      periodInvoices([pending, paid, expense, overdue], 'expense', '2026-12'),
    ).toEqual([expense]);
    expect(
      periodInvoices([pending, paid, overdue], 'income', 'all'),
    ).toHaveLength(3);
  });
  it('exclui cancelados dos valores e soma centavos', () => {
    const result = calculateSummary([
      pending,
      paid,
      cancelled,
      { ...pending, id: id(7), valor: 0.1 },
    ]);
    expect(result.paidAmount).toBe(100.1);
    expect(result.pendingAmount).toBe(200.3);
    expect(result.cancelledCount).toBe(1);
  });
  it('não converte CANCELADO nem situações desconhecidas em pendente', () => {
    expect(normalizeStatus('CANCELADO')).toBe('CANCELADO');
    expect(() => normalizeStatus('MISTERIOSO')).toThrow();
    expect(mapFaturaFromAPI({ ...pending, status: 'CANCELADO' }).status).toBe(
      'CANCELADO',
    );
    expect(() => mapFaturaFromAPI({ ...pending, valor: 'inválido' })).toThrow();
  });
  it('considera atraso civil sem alterar o status persistido', () => {
    expect(effectiveStatus(overdue)).toBe('VENCIDO');
    expect(overdue.status).toBe('PENDENTE');
    expect(effectiveStatus(cancelled)).toBe('CANCELADO');
  });
  it('navega pela virada do ano e usa a data de Recife', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(monthLabel('2026-12')).toBe('Dezembro de 2026');
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z'));
    expect(todayCivil()).toBe('2026-12-01');
  });
  it.each([
    ['1.234,56', '1234.56'],
    ['100,1', '100.10'],
    ['100', '100.00'],
    ['0', null],
    ['1,234.56', null],
    ['-50,00', null],
  ])('converte %s em decimal de contrato', (input, expected) => {
    expect(decimalFromBR(input)).toBe(expected);
  });
});
describe('Gestão financeira minimalista', () => {
  it('começa no mês atual com saldo, entradas, saídas e valores em aberto', async () => {
    const { container } = render(<FinancialContainer />);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Nova cobrança' }),
      ).toBeEnabled(),
    );
    expect(screen.getByRole('button', { name: 'Visão geral' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Período')).toHaveTextContent(
      'Dezembro de 2026',
    );
    expect(container.querySelector('.finance-summary')).toHaveTextContent(
      '100,10',
    );
    expect(container.querySelector('.finance-summary')).toHaveTextContent(
      '200,20',
    );
    expect(container.querySelector('.finance-summary')).toHaveTextContent(
      '500,00',
    );
    expect(
      screen.queryByRole('button', {
        name: 'Abrir cobrança: Honorário de novembro',
      }),
    ).not.toBeInTheDocument();
  });
  it('alterna para despesas com totais e ações próprios', async () => {
    render(<FinancialContainer />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Despesas' }));
    expect(screen.getByText('A pagar')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Abrir cobrança: Custas judiciais' }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Abrir cobrança: Custas judiciais' }),
    );
    expect(
      screen.getByRole('heading', { name: 'Registrar pagamento' }),
    ).toBeInTheDocument();
  });
  it('permite consultar vencidas de meses anteriores em Todo o período', async () => {
    render(<FinancialContainer />);
    await ready();
    fireEvent.keyDown(screen.getByLabelText('Período'), { key: 'Enter' });
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Todo o período' }),
    );
    expect(
      screen.getByRole('button', {
        name: 'Abrir cobrança: Honorário de novembro',
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Vencidas/ }));
    expect(
      screen.queryByRole('button', {
        name: 'Abrir cobrança: Honorários contratuais',
      }),
    ).not.toBeInTheDocument();
  });
  it('busca e pagina sem alterar os totais do período', async () => {
    vi.mocked(api.listarFaturas).mockResolvedValue(
      Array.from({ length: 12 }, (_, n) => ({
        ...pending,
        id: id(n + 1),
        descricao: `Parcela ${n + 1}`,
        valor: 100,
      })),
    );
    const { container } = render(<FinancialContainer />);
    fireEvent.click(screen.getByRole('button', { name: 'Recebimentos' }));
    await screen.findByRole('button', { name: 'Abrir cobrança: Parcela 1' });
    expect(container.querySelector('.finance-summary')).toHaveTextContent(
      '1.200,00',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(screen.getByText('11–12 de 12')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar cobranças'), {
      target: { value: 'Parcela 12' },
    });
    expect(screen.getByText('1–1 de 1')).toBeInTheDocument();
    expect(container.querySelector('.finance-summary')).toHaveTextContent(
      '1.200,00',
    );
  });
  it('registra data brasileira e forma somente após confirmar na API', async () => {
    vi.mocked(api.atualizarFatura).mockResolvedValue({
      ...pending,
      status: 'PAGO',
      data_pagamento: '2026-12-02',
      forma_pagamento: PaymentMethod.PIX,
    });
    render(<FinancialContainer />);
    await openPending();
    fillPayment();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Recebimento registrado.',
    );
    expect(api.atualizarFatura).toHaveBeenCalledWith(
      pending.id,
      { status: 'PAGO', data_pagamento: '2026-12-02', forma_pagamento: 'PIX' },
      expect.any(Object),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('exige data válida e forma antes de enviar o pagamento', async () => {
    render(<FinancialContainer />);
    await openPending();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('forma de pagamento');
    expect(api.atualizarFatura).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Forma de pagamento'), {
      target: { value: 'PIX' },
    });
    fireEvent.change(screen.getByLabelText('Recebido em'), {
      target: { value: '31/02/2026' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(api.atualizarFatura).not.toHaveBeenCalled();
  });
  it('mantém os dados e o painel quando a API rejeita o recebimento', async () => {
    vi.mocked(api.atualizarFatura).mockRejectedValue(
      new Error('Sem permissão.'),
    );
    render(<FinancialContainer />);
    await openPending();
    fillPayment();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sem permissão.',
    );
    expect(screen.getByLabelText('Recebido em')).toHaveValue('02/12/2026');
    expect(screen.getByLabelText('Forma de pagamento')).toHaveValue('PIX');
    expect(
      screen.queryByText('Recebimento registrado.'),
    ).not.toBeInTheDocument();
  });
  it('bloqueia repetição de resultado incerto e permite conferir o registro', async () => {
    vi.mocked(api.atualizarFatura).mockRejectedValue(
      new api.UnconfirmedFinancialError('Confira a cobrança.'),
    );
    vi.mocked(api.obterFaturaPorId).mockResolvedValue({
      ...pending,
      status: 'PAGO',
      forma_pagamento: PaymentMethod.PIX,
      data_pagamento: '2026-12-02',
    });
    render(<FinancialContainer />);
    await openPending();
    fillPayment();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    await screen.findByRole('alert');
    expect(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Conferir atualização' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Atualização conferida.',
    );
    expect(api.atualizarFatura).toHaveBeenCalledTimes(1);
  });
  it('duplo clique não gera dois pagamentos', async () => {
    let resolve!: (value: Invoice) => void;
    vi.mocked(api.atualizarFatura).mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<FinancialContainer />);
    await openPending();
    fillPayment();
    const button = screen.getByRole('button', {
      name: 'Confirmar recebimento',
    });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(api.atualizarFatura).toHaveBeenCalledTimes(1);
    resolve({
      ...pending,
      status: 'PAGO',
      data_pagamento: '2026-12-02',
      forma_pagamento: PaymentMethod.PIX,
    });
    await screen.findByRole('status');
  });
  it('em lote mantém as falhas selecionadas e aplica somente os sucessos', async () => {
    const second = {
      ...pending,
      id: id(9),
      descricao: 'Segunda cobrança',
      valor: 300,
    };
    vi.mocked(api.listarFaturas).mockResolvedValue([pending, second]);
    vi.mocked(api.atualizarFatura).mockImplementation(async (identifier) => {
      if (identifier === second.id) throw new Error('Registro bloqueado.');
      return {
        ...pending,
        status: 'PAGO',
        data_pagamento: '2026-12-02',
        forma_pagamento: PaymentMethod.PIX,
      };
    });
    render(<FinancialContainer />);
    await ready();
    fireEvent.click(screen.getByLabelText('Selecionar cobranças desta página'));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Registrar recebimento',
      }),
    );
    fillPayment();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '1 de 2 confirmadas.',
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('300,00');
    expect(
      screen.queryByText('Recebimento registrado.'),
    ).not.toBeInTheDocument();
  });
  it('reabre somente após confirmação e limpa os dados de pagamento', async () => {
    vi.mocked(api.atualizarFatura).mockResolvedValue({
      ...paid,
      status: 'PENDENTE',
      data_pagamento: null,
      forma_pagamento: null,
    });
    render(<FinancialContainer />);
    await ready();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Abrir cobrança: Recebimento anterior',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir cobrança' }));
    expect(api.atualizarFatura).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar reabertura' }),
    );
    await screen.findByRole('status');
    expect(api.atualizarFatura).toHaveBeenCalledWith(
      paid.id,
      { status: 'PENDENTE', data_pagamento: null, forma_pagamento: null },
      expect.any(Object),
    );
  });
  it('cria cobrança com valor brasileiro e vínculos escolhidos, sem UUID digitado', async () => {
    vi.mocked(api.criarFatura).mockResolvedValue({
      ...pending,
      descricao: 'Nova assessoria',
      valor: 1234.56,
    });
    render(<FinancialContainer />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Nova cobrança' }));
    fireEvent.change(screen.getByLabelText('Descrição'), {
      target: { value: 'Nova assessoria' },
    });
    fireEvent.change(screen.getByLabelText('Valor (R$)'), {
      target: { value: '1.234,56' },
    });
    fireEvent.change(screen.getByLabelText('Cliente'), {
      target: { value: id(10) },
    });
    fireEvent.change(screen.getByLabelText('Processo'), {
      target: { value: id(20) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar cobrança' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cobrança salva.',
    );
    expect(api.criarFatura).toHaveBeenCalledWith(
      expect.objectContaining({
        valor: '1234.56',
        cliente: id(10),
        processo: id(20),
        forma_pagamento: null,
      }),
      expect.any(Object),
    );
  });
  it('não mostra total zero como sucesso quando o carregamento falha', async () => {
    vi.mocked(api.listarFaturas).mockRejectedValue(
      new Error('API indisponível'),
    );
    const { container } = render(<FinancialContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'API indisponível',
    );
    expect(container.querySelector('.finance-summary')).not.toHaveTextContent(
      '0,00',
    );
    expect(
      screen.queryByText('Nenhuma cobrança neste período.'),
    ).not.toBeInTheDocument();
  });
  it('mantém o painel durante o salvamento e restaura o foco ao fechar', async () => {
    let resolve!: (value: Invoice) => void;
    vi.mocked(api.atualizarFatura).mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<FinancialContainer />);
    await openPending();
    fillPayment();
    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    resolve({
      ...pending,
      status: 'PAGO',
      data_pagamento: '2026-12-02',
      forma_pagamento: PaymentMethod.PIX,
    });
    await screen.findByRole('status');
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'Abrir cobrança: Honorários contratuais',
        }),
      ).toHaveFocus(),
    );
  });
  it('exporta somente o filtro atual com cabeçalhos alinhados e escape de células', async () => {
    vi.mocked(api.listarFaturas).mockResolvedValue([
      { ...pending, clienteNome: '=1+1', descricao: 'Assessoria "tributária"' },
      expense,
    ]);
    let saved!: Blob;
    const create = vi.fn((blob: Blob) => {
      saved = blob;
      return 'blob:finance-export';
    });
    const revoke = vi.fn();
    const oldCreate = URL.createObjectURL,
      oldRevoke = URL.revokeObjectURL;
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    try {
      render(<FinancialContainer />);
      fireEvent.click(screen.getByRole('button', { name: 'Recebimentos' }));
      await screen.findByRole('button', {
        name: 'Abrir cobrança: Assessoria "tributária"',
      });
      fireEvent.keyDown(screen.getByRole('button', { name: 'Mais ações' }), {
        key: 'ArrowDown',
      });
      fireEvent.click(
        await screen.findByRole('menuitem', { name: 'Exportar CSV' }),
      );
      const csv = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsText(saved);
      });
      expect(csv).toContain('"ID";"Cliente";"Descrição";"Processo"');
      expect(csv).toContain('"200,20"');
      expect(csv).toContain('"Assessoria ""tributária"""');
      expect(csv).toContain("'=1+1");
      expect(csv).not.toContain('Custas judiciais');
      expect(revoke).toHaveBeenCalledWith('blob:finance-export');
    } finally {
      URL.createObjectURL = oldCreate;
      URL.revokeObjectURL = oldRevoke;
      click.mockRestore();
    }
  });
});

describe('Balanço, clientes PF/PJ e PDF', () => {
  it('calcula saldo realizado em centavos sem somar previsões ou cancelados', () => {
    expect(
      calculateBalance(
        [
          paid,
          {
            ...expense,
            status: 'PAGO',
            valor: 50.2,
            data_pagamento: '2026-12-01',
          },
          pending,
          cancelled,
          { ...paid, id: id(20), data_pagamento: '2026-11-30' },
        ],
        '2026-12',
      ),
    ).toEqual({
      income: 100.1,
      expense: 50.2,
      balance: 49.9,
      receivable: 200.2,
      payable: 0,
    });
    expect(
      calculateBalance(
        [{ ...expense, status: 'PAGO', data_pagamento: '2026-12-01' }],
        '2026-12',
      ).balance,
    ).toBe(-500);
  });
  it('mostra pessoa jurídica e CNPJ sem inferir pelo nome', async () => {
    vi.mocked(api.listarFaturas).mockResolvedValue([
      {
        ...pending,
        clienteNome: 'Aurora Ltda.',
        cliente_tipo_pessoa: 'PJ',
        cliente_documento: '12ABC34501DE35',
      },
    ]);
    render(<FinancialContainer />);
    await ready();
    expect(screen.getByText('Pessoa jurídica')).toBeInTheDocument();
    expect(screen.getByText('CNPJ 12.ABC.345/01DE-35')).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Lançamento' }),
    ).toBeInTheDocument();
    expect(formatDocument('12345678901', 'PF')).toBe('123.456.789-01');
  });
  it('separa visão geral, recebimentos e despesas', async () => {
    render(<FinancialContainer />);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Nova cobrança' }),
      ).toBeEnabled(),
    );
    expect(
      screen.getByLabelText('Balanço geral do período'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recebimentos' }));
    expect(
      screen.queryByLabelText('Balanço geral do período'),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Resumo de recebimentos')).toHaveTextContent(
      '100,10',
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Despesas' }));
    expect(screen.getByLabelText('Resumo de despesas')).toHaveTextContent(
      '500,00',
    );
    expect(
      screen.queryByLabelText('Resumo de recebimentos'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Próximo mês' }),
    ).not.toBeInTheDocument();
  });
  it('baixa o PDF completo do período com trava de duplo clique', async () => {
    const create = vi.fn(() => 'blob:report'),
      revoke = vi.fn();
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    let resolve!: (blob: Blob) => void;
    vi.mocked(api.gerarRelatorio).mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(<FinancialContainer />);
    await ready();
    fireEvent.change(screen.getByLabelText('Buscar cobranças'), {
      target: { value: 'inexistente' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Relatório PDF' }));
    const button = screen.getByRole('button', { name: 'Gerar PDF' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(api.gerarRelatorio).toHaveBeenCalledTimes(1);
    expect(api.gerarRelatorio).toHaveBeenCalledWith({ ano: 2026 }, undefined);
    const blob = new Blob(['%PDF-fixture'], { type: 'application/pdf' });
    resolve(blob);
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith(blob);
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(
      'relatorio-financeiro-2026.pdf',
    );
    click.mockRestore();
  });
  it('mostra falha do relatório e permite tentar novamente sem baixar arquivo', async () => {
    vi.mocked(api.gerarRelatorio).mockRejectedValue(
      new Error('Falha ao gerar relatório.'),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    render(<FinancialContainer />);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Relatório PDF' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Falha ao gerar relatório.',
    );
    expect(click).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Gerar PDF' })).toBeEnabled();
    click.mockRestore();
  });
});

it('envia intervalo independente do mês e rejeita datas invertidas', async () => {
  vi.mocked(api.gerarRelatorio).mockRejectedValue(new Error('Indisponível'));
  render(<FinancialContainer />);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Relatório PDF' })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Relatório PDF' }));
  fireEvent.change(screen.getByLabelText('Período do relatório'), {
    target: { value: 'range' },
  });
  fireEvent.change(screen.getByLabelText('Data inicial'), {
    target: { value: '15/11/2026' },
  });
  fireEvent.change(screen.getByLabelText('Data final'), {
    target: { value: '01/11/2026' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Gerar PDF' }));
  expect(screen.getByRole('alert')).toHaveTextContent('posterior');
  expect(api.gerarRelatorio).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Data final'), {
    target: { value: '20/12/2026' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Gerar PDF' }));
  expect(api.gerarRelatorio).toHaveBeenCalledWith(
    { data_inicio: '2026-11-15', data_fim: '2026-12-20' },
    undefined,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Indisponível');
});

it('navega pelos meses anteriores sem oferecer meses futuros', async () => {
  render(<FinancialContainer />);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Nova cobrança' })).toBeEnabled(),
  );
  expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
  expect(screen.getByLabelText('Período')).toHaveTextContent(
    'Novembro de 2026',
  );
  expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
  expect(screen.getByLabelText('Período')).toHaveTextContent(
    'Dezembro de 2026',
  );
  expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled();
  fireEvent.keyDown(screen.getByLabelText('Período'), { key: 'Enter' });
  await screen.findByRole('menuitemradio', { name: 'Dezembro de 2026' });
  expect(
    screen.queryByRole('menuitemradio', { name: /2027|2028/ }),
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole('menuitemradio')).toHaveLength(13);
});

it('alimenta a evolução com os valores das faturas carregadas pela API', async () => {
  const { container } = render(<FinancialContainer />);
  await screen.findByRole('heading', { name: 'Evolução do saldo' });
  await waitFor(() =>
    expect(
      container.querySelector('.finance-chart .sr-only'),
    ).toHaveTextContent('100,10'),
  );
  expect(container.querySelector('.finance-chart .sr-only')).toHaveTextContent(
    '199,70',
  );
  expect(
    container.querySelector('.finance-chart .sr-only'),
  ).not.toHaveTextContent('999,00');
});

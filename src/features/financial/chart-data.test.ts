import { describe, it, expect } from 'vitest';
import type { Invoice } from './types';
import { cashFlowSeries } from './chart-data';
const invoice: Invoice = {
  id: '1',
  cliente: null,
  processo: null,
  descricao: 'Honorários',
  valor: 100.1,
  tipo: 'CONTRATUAL',
  status: 'PAGO',
  data_vencimento: '2026-11-20',
  data_pagamento: '2026-12-01',
};
describe('Evolução financeira a partir das faturas', () => {
  it('usa quitação para realizado, vencimento para abertos e exclui cancelados', () => {
    const data = cashFlowSeries(
      [
        invoice,
        {
          ...invoice,
          id: '2',
          status: 'PENDENTE',
          valor: 200.2,
          data_vencimento: '2026-12-10',
          data_pagamento: null,
        },
        {
          ...invoice,
          id: '3',
          tipo: 'DESPESA',
          status: 'PENDENTE',
          valor: 500,
          data_vencimento: '2026-12-10',
          data_pagamento: null,
        },
        { ...invoice, id: '4', status: 'CANCELADO', valor: 9000 },
      ],
      '2026-12',
    );
    expect(data).toHaveLength(31);
    expect(data[0]).toEqual({
      date: '2026-12-01',
      actual: 100.1,
      projected: 100.1,
    });
    expect(data[9]).toEqual({
      date: '2026-12-10',
      actual: 100.1,
      projected: -199.7,
    });
    expect(data[30].projected).toBe(-199.7);
  });
  it('respeita o período e mantém despesas quitadas como saída', () => {
    const data = cashFlowSeries(
      [
        { ...invoice, tipo: 'DESPESA', valor: 50.2 },
        { ...invoice, id: '2', data_pagamento: '2026-11-30', valor: 9999 },
      ],
      '2026-12',
    );
    expect(data[0].actual).toBe(-50.2);
    expect(data[30].projected).toBe(-50.2);
  });
  it('agrupa todo o período por mês sem datas fictícias de pagamento', () => {
    expect(
      cashFlowSeries(
        [
          { ...invoice, data_pagamento: '2026-10-15' },
          invoice,
          {
            ...invoice,
            status: 'PENDENTE',
            valor: 50,
            data_vencimento: '2026-12-12',
            data_pagamento: null,
          },
        ],
        'all',
      ),
    ).toEqual([
      { date: '2026-10-01', actual: 100.1, projected: 100.1 },
      { date: '2026-12-01', actual: 200.2, projected: 250.2 },
    ]);
  });
  it('mantém vazio sem inventar movimentos ou incluir cancelamentos', () => {
    expect(cashFlowSeries([], 'all')).toEqual([]);
    expect(
      cashFlowSeries([{ ...invoice, status: 'CANCELADO' }], '2026-12').every(
        (p) => p.actual === 0 && p.projected === 0,
      ),
    ).toBe(true);
  });
});

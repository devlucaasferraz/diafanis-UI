import type { Invoice } from './types';
import { periodInvoices } from './utils';
export interface CashFlowPoint {
  date: string;
  actual: number;
  projected: number;
}

/** Variação acumulada dos lançamentos; não representa saldo bancário importado. */
export function cashFlowSeries(
  invoices: Invoice[],
  month: string,
): CashFlowPoint[] {
  const rows = [
    ...periodInvoices(invoices, 'income', month),
    ...periodInvoices(invoices, 'expense', month),
  ].filter((i) => i.status !== 'CANCELADO');
  const changes = new Map<string, { actual: number; open: number }>();
  for (const invoice of rows) {
    const date =
      invoice.status === 'PAGO'
        ? invoice.data_pagamento
        : invoice.data_vencimento;
    if (!date) continue;
    const key = month === 'all' ? `${date.slice(0, 7)}-01` : date;
    const point = changes.get(key) ?? { actual: 0, open: 0 };
    const cents =
      Math.round(invoice.valor * 100) * (invoice.tipo === 'DESPESA' ? -1 : 1);
    if (invoice.status === 'PAGO') point.actual += cents;
    else point.open += cents;
    changes.set(key, point);
  }
  let dates: string[];
  if (month === 'all') dates = [...changes.keys()].sort();
  else {
    const [year, number] = month.split('-').map(Number);
    const days = new Date(Date.UTC(year, number, 0, 12)).getUTCDate();
    dates = Array.from(
      { length: days },
      (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
    );
  }
  let actual = 0,
    open = 0;
  return dates.map((date) => {
    const change = changes.get(date);
    actual += change?.actual ?? 0;
    open += change?.open ?? 0;
    return { date, actual: actual / 100, projected: (actual + open) / 100 };
  });
}

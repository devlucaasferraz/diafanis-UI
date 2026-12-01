import type {
  FaturaAPIResponse,
  FinancialDirection,
  Invoice,
  InvoiceStatus,
} from './types';
import {
  paymentMethodDefinitions,
  type PaymentMethod,
} from './payment-method.enum';
export const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    value,
  );
export function formatDateBR(value?: string | null) {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
export const formatShortId = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;
export function todayCivil() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (name: string) => parts.find((p) => p.type === name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function monthLabel(month: string) {
  if (month === 'all') return 'Todo o período';
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(new Date(`${month}-15T12:00:00Z`))
    .replace(/^./, (c) => c.toUpperCase());
}
export function shiftMonth(month: string, delta: number) {
  const [y, m] = (month === 'all' ? todayCivil().slice(0, 7) : month)
    .split('-')
    .map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 15)).toISOString().slice(0, 7);
}
export function normalizeStatus(value?: string | null): InvoiceStatus {
  const aliases: Record<string, InvoiceStatus> = {
    PAID: 'PAGO',
    OVERDUE: 'VENCIDO',
    PAGO: 'PAGO',
    PENDENTE: 'PENDENTE',
    VENCIDO: 'VENCIDO',
    CANCELADO: 'CANCELADO',
  };
  const status = aliases[(value ?? '').trim().toUpperCase()];
  if (!status) throw new Error('Situação da cobrança não reconhecida.');
  return status;
}
export const normalizeFeeType = (value?: string | null) =>
  (value ?? '').trim().toUpperCase();
export const formatFeeTypeLabel = (type: string) =>
  ({
    CONTRATUAL: 'Contratual',
    SUCUMBENCIAL: 'Sucumbencial',
    RECEITA: 'Receita',
    DESPESA: 'Despesa',
  })[type] ?? type;
export const paymentMethodLabel = (method?: PaymentMethod | null) =>
  paymentMethodDefinitions.find((m) => m.value === method)?.label ??
  'Não informada';
export function mapFaturaFromAPI(
  raw: FaturaAPIResponse,
  names?: Record<string, string>,
): Invoice {
  const amount = Number(raw.valor);
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error('A API retornou um valor de cobrança inválido.');
  return {
    ...raw,
    valor: amount,
    status: normalizeStatus(raw.status),
    tipo: normalizeFeeType(raw.tipo),
    forma_pagamento: raw.forma_pagamento ?? null,
    clienteNome:
      raw.cliente_nome || (raw.cliente ? names?.[raw.cliente] : undefined),
    processoNumero: raw.processo_numero ?? undefined,
  };
}
export function periodInvoices(
  invoices: Invoice[],
  direction: FinancialDirection,
  month: string,
) {
  return invoices.filter(
    (i) =>
      (direction === 'expense' ? i.tipo === 'DESPESA' : i.tipo !== 'DESPESA') &&
      (month === 'all' ||
        (i.status === 'PAGO' ? i.data_pagamento : i.data_vencimento)?.slice(
          0,
          7,
        ) === month),
  );
}
export function calculateSummary(invoices: Invoice[]) {
  const sum = (status: InvoiceStatus) =>
    invoices
      .filter((i) => effectiveStatus(i) === status)
      .reduce((total, i) => total + Math.round(i.valor * 100), 0) / 100;
  const count = (status: InvoiceStatus) =>
    invoices.filter((i) => effectiveStatus(i) === status).length;
  const paidAmount = sum('PAGO'),
    pendingAmount = sum('PENDENTE'),
    overdueAmount = sum('VENCIDO');
  return {
    totalBilled: paidAmount,
    totalEstimated:
      Math.round((paidAmount + pendingAmount + overdueAmount) * 100) / 100,
    totalCount: invoices.length,
    paidCount: count('PAGO'),
    paidAmount,
    pendingCount: count('PENDENTE'),
    pendingAmount,
    overdueCount: count('VENCIDO'),
    overdueAmount,
    cancelledCount: count('CANCELADO'),
  };
}
export function decimalFromBR(value: string) {
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(value.trim()))
    return null;
  const [whole, fraction = ''] = value.trim().replace(/\./g, '').split(',');
  const result = `${whole}.${fraction.padEnd(2, '0')}`;
  return Number(result) > 0 && Number(result) <= 99999999.99 ? result : null;
}
export function effectiveStatus(
  invoice: Invoice,
  today = todayCivil(),
): InvoiceStatus {
  return invoice.status === 'PENDENTE' && invoice.data_vencimento < today
    ? 'VENCIDO'
    : invoice.status;
}

export function calculateBalance(invoices: Invoice[], month: string) {
  const income = calculateSummary(periodInvoices(invoices, 'income', month));
  const expense = calculateSummary(periodInvoices(invoices, 'expense', month));
  return {
    income: income.paidAmount,
    expense: expense.paidAmount,
    balance:
      (Math.round(income.paidAmount * 100) -
        Math.round(expense.paidAmount * 100)) /
      100,
    receivable:
      (Math.round(income.pendingAmount * 100) +
        Math.round(income.overdueAmount * 100)) /
      100,
    payable:
      (Math.round(expense.pendingAmount * 100) +
        Math.round(expense.overdueAmount * 100)) /
      100,
  };
}
export function formatDocument(document?: string | null, type?: string | null) {
  if (!document) return '';
  if (type === 'PJ')
    return document.replace(
      /^(.{2})(.{3})(.{3})(.{4})(.{2})$/,
      '$1.$2.$3/$4-$5',
    );
  return document.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}

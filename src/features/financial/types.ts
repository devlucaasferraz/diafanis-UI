import type { PaymentMethod } from './payment-method.enum';
export type InvoiceStatus = 'PAGO' | 'PENDENTE' | 'VENCIDO' | 'CANCELADO';
export type FeeType = 'CONTRATUAL' | 'SUCUMBENCIAL' | 'RECEITA' | 'DESPESA';
export type FinancialDirection = 'income' | 'expense';
export interface Cliente {
  id: string;
  nome: string;
  cpf?: string | null;
  cnpj?: string | null;
  tipo_pessoa?: 'PF' | 'PJ';
  telefone_whatsapp?: string;
  data_nascimento?: string;
}
export interface Processo {
  id: string;
  numero_processo: string;
  cliente?: string | null;
}
export interface FaturaAPIResponse {
  id: string;
  cliente: string | null;
  processo: string | null;
  descricao: string;
  valor: string | number;
  tipo: string;
  status: string;
  data_vencimento: string;
  data_pagamento: string | null;
  forma_pagamento?: PaymentMethod | null;
  escritorio?: string | null;
  cliente_tipo_pessoa?: 'PF' | 'PJ' | null;
  cliente_documento?: string | null;
  cliente_nome?: string | null;
  processo_numero?: string | null;
  created_at?: string;
  updated_at?: string;
}
export interface Invoice extends Omit<FaturaAPIResponse, 'valor' | 'status'> {
  valor: number;
  status: InvoiceStatus;
  clienteNome?: string;
  processoNumero?: string;
}
export interface FaturaPayload {
  cliente?: string | null;
  processo?: string | null;
  descricao?: string;
  valor: string | number;
  tipo: string;
  status: InvoiceStatus;
  data_vencimento: string;
  data_pagamento?: string | null;
  forma_pagamento?: PaymentMethod | null;
}
export type InvoiceFilterTab = 'all' | InvoiceStatus;
export type InvoiceSortField = 'data_vencimento' | 'valor' | 'descricao';
export type SortOrder = 'asc' | 'desc';
export interface FinancialSummaryData {
  totalBilled: number;
  totalEstimated: number;
  totalCount: number;
  paidCount: number;
  paidAmount: number;
  pendingCount: number;
  pendingAmount: number;
  overdueCount: number;
  overdueAmount: number;
  cancelledCount: number;
}
export interface PaymentInput {
  data_pagamento: string;
  forma_pagamento: PaymentMethod;
}

export type ReportPeriod =
  | { ano: number }
  | { data_inicio: string; data_fim: string };

import type { Dispatch, SetStateAction } from 'react';
import {
  IoEllipsisHorizontal,
  IoBusinessOutline,
  IoPersonOutline,
  IoPricetagOutline,
} from 'react-icons/io5';
import { Checkbox } from '@/features/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/features/ui/dropdown-menu';
import type { FinancialDirection, Invoice } from './types';
import { FinancialStatusBadge } from './FinancialBadge';
import {
  effectiveStatus,
  formatCurrency,
  formatDateBR,
  formatDocument,
  paymentMethodLabel,
  formatFeeTypeLabel,
} from './utils';

interface Props {
  invoices: Invoice[];
  selectedIds: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
  direction: FinancialDirection;
  onOpen: (invoice: Invoice) => void;
  onEdit: (invoice: Invoice) => void;
}
export function FinancialTable({
  invoices,
  selectedIds,
  setSelected,
  direction,
  onOpen,
  onEdit,
}: Props) {
  const selection = new Set(selectedIds);
  const eligible = invoices.filter(
    (i) => i.status === 'PENDENTE' || i.status === 'VENCIDO',
  );
  const allSelected =
    eligible.length > 0 && eligible.every((i) => selection.has(i.id));
  return (
    <div className="finance-table-wrap">
      <table className="finance-table">
        <thead>
          <tr>
            <th className="finance-check">
              <Checkbox
                aria-label="Selecionar cobranças desta página"
                checked={
                  allSelected
                    ? true
                    : eligible.some((i) => selection.has(i.id))
                      ? 'indeterminate'
                      : false
                }
                onCheckedChange={(checked) =>
                  setSelected((old) =>
                    checked
                      ? Array.from(
                          new Set([...old, ...eligible.map((i) => i.id)]),
                        )
                      : old.filter((id) => !eligible.some((i) => i.id === id)),
                  )
                }
              />
            </th>
            <th>Lançamento</th>
            <th className="finance-desktop finance-identity-column">Cliente</th>
            <th className="finance-desktop finance-date-column">Datas</th>
            <th className="finance-value">Valor</th>
            <th className="finance-desktop">Situação</th>
            <th className="finance-row-action">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr
              key={invoice.id}
              className={selection.has(invoice.id) ? 'selected' : ''}
            >
              <td className="finance-check">
                <Checkbox
                  aria-label={`Selecionar ${invoice.descricao}`}
                  disabled={
                    invoice.status === 'PAGO' || invoice.status === 'CANCELADO'
                  }
                  checked={selection.has(invoice.id)}
                  onCheckedChange={(checked) =>
                    setSelected((old) =>
                      checked
                        ? [...old, invoice.id]
                        : old.filter((id) => id !== invoice.id),
                    )
                  }
                />
              </td>
              <td>
                <button
                  className="finance-client"
                  data-invoice-id={invoice.id}
                  aria-label={`Abrir cobrança: ${invoice.descricao}`}
                  onClick={() => onOpen(invoice)}
                >
                  <span>
                    <strong>
                      {invoice.descricao || formatFeeTypeLabel(invoice.tipo)}
                    </strong>
                    <span>
                      {formatFeeTypeLabel(invoice.tipo)}
                      {invoice.processoNumero
                        ? ` · Processo ${invoice.processoNumero}`
                        : ''}
                    </span>
                    <span className="finance-mobile-client">
                      {invoice.clienteNome ??
                        (invoice.cliente
                          ? 'Cliente não carregado'
                          : 'Sem cliente vinculado')}
                      {invoice.cliente_tipo_pessoa
                        ? ` · ${invoice.cliente_tipo_pessoa}`
                        : ''}
                    </span>
                    <span className="finance-mobile-meta">
                      {formatDateBR(invoice.data_vencimento)} ·{' '}
                      <FinancialStatusBadge
                        status={effectiveStatus(invoice)}
                        expense={direction === 'expense'}
                      />
                    </span>
                  </span>
                </button>
              </td>
              <td className="finance-desktop">
                <span className="finance-identity">
                  {invoice.cliente_tipo_pessoa === 'PJ' ? (
                    <IoBusinessOutline aria-hidden="true" />
                  ) : invoice.cliente_tipo_pessoa === 'PF' ? (
                    <IoPersonOutline aria-hidden="true" />
                  ) : (
                    <IoPricetagOutline aria-hidden="true" />
                  )}
                  <span>
                    <span className="finance-client-name">
                      {invoice.clienteNome ??
                        (invoice.cliente
                          ? 'Cliente não carregado'
                          : 'Sem cliente vinculado')}
                    </span>
                    <small>
                      {invoice.cliente_tipo_pessoa === 'PJ'
                        ? 'Pessoa jurídica'
                        : invoice.cliente_tipo_pessoa === 'PF'
                          ? 'Pessoa física'
                          : 'Tipo não informado'}
                    </small>
                    {invoice.cliente_documento && (
                      <small>
                        {invoice.cliente_tipo_pessoa === 'PJ' ? 'CNPJ' : 'CPF'}{' '}
                        {formatDocument(
                          invoice.cliente_documento,
                          invoice.cliente_tipo_pessoa,
                        )}
                      </small>
                    )}
                  </span>
                </span>
              </td>
              <td className="finance-desktop finance-dates">
                <span>
                  <small>Vence em</small>
                  {formatDateBR(invoice.data_vencimento)}
                </span>
                {invoice.status === 'PAGO' && (
                  <span>
                    <small>Quitado em</small>
                    {formatDateBR(invoice.data_pagamento)}
                  </span>
                )}
              </td>
              <td className="finance-value">{formatCurrency(invoice.valor)}</td>
              <td className="finance-desktop">
                <FinancialStatusBadge
                  status={effectiveStatus(invoice)}
                  expense={direction === 'expense'}
                />
                {invoice.status === 'PAGO' && (
                  <small className="finance-method">
                    {paymentMethodLabel(invoice.forma_pagamento)}
                  </small>
                )}
              </td>
              <td className="finance-row-action">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="finance-icon-button"
                      aria-label={`Ações de ${invoice.descricao}`}
                    >
                      <IoEllipsisHorizontal size={18} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="prisma-theme">
                    <DropdownMenuItem onSelect={() => onOpen(invoice)}>
                      Abrir cobrança
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onEdit(invoice)}>
                      Editar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

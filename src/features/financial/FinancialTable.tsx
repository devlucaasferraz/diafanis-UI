import type { Dispatch, SetStateAction } from 'react';
import { IoEllipsisHorizontal } from 'react-icons/io5';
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
            <th>Cliente</th>
            <th className="finance-desktop">Vencimento</th>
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
                  <span className="finance-avatar" aria-hidden="true">
                    {(invoice.clienteNome ?? 'SC')
                      .split(' ')
                      .slice(0, 2)
                      .map((s) => s[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <span>
                    <strong>
                      {invoice.clienteNome ??
                        (invoice.cliente
                          ? 'Cliente não carregado'
                          : 'Sem cliente vinculado')}
                    </strong>
                    <span>
                      {invoice.descricao || formatFeeTypeLabel(invoice.tipo)}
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
                {formatDateBR(invoice.data_vencimento)}
              </td>
              <td className="finance-value">{formatCurrency(invoice.valor)}</td>
              <td className="finance-desktop">
                <FinancialStatusBadge
                  status={effectiveStatus(invoice)}
                  expense={direction === 'expense'}
                />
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

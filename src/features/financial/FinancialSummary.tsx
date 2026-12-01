import { IoArrowDownOutline, IoArrowUpOutline } from 'react-icons/io5';
import type { FinancialDirection, FinancialSummaryData } from './types';
import { formatCurrency } from './utils';
function Money({ value }: { value: number }) {
  const [whole, cents] = formatCurrency(value).split(',');
  return (
    <strong>
      {whole}
      <span>,{cents}</span>
    </strong>
  );
}
export function FinancialSummary({
  summary,
  direction,
  allPeriod,
  loading,
}: {
  summary: FinancialSummaryData;
  direction: FinancialDirection;
  allPeriod: boolean;
  loading: boolean;
}) {
  const expense = direction === 'expense';
  return (
    <div className="finance-summary" aria-busy={loading}>
      <div>
        <span>
          <IoArrowDownOutline aria-hidden="true" />
          {expense ? 'Pago' : 'Recebido'}
          {allPeriod ? ' no período' : ' no mês'}
        </span>
        {loading ? (
          <strong aria-label="Carregando total">—</strong>
        ) : (
          <Money value={summary.paidAmount} />
        )}
      </div>
      <div>
        <span>
          <IoArrowUpOutline aria-hidden="true" />
          {expense ? 'A pagar' : 'A receber'}
        </span>
        {loading ? (
          <strong aria-label="Carregando total">—</strong>
        ) : (
          <Money
            value={
              Math.round(
                (summary.pendingAmount + summary.overdueAmount) * 100,
              ) / 100
            }
          />
        )}
      </div>
    </div>
  );
}

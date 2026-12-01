import { IoArrowDownOutline, IoArrowUpOutline } from 'react-icons/io5';
import { formatCurrency, type calculateBalance } from './utils';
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
  balance,
  loading,
}: {
  balance: ReturnType<typeof calculateBalance>;
  loading: boolean;
}) {
  const amount = (value: number) =>
    loading ? (
      <strong aria-label="Carregando total">—</strong>
    ) : (
      <Money value={value} />
    );
  return (
    <div
      className="finance-summary"
      aria-busy={loading}
      aria-label="Balanço geral do período"
    >
      <div className="finance-balance">
        <span>Saldo do período</span>
        {amount(balance.balance)}
        <small>Recebimentos menos despesas pagas</small>
      </div>
      <div>
        <span>
          <IoArrowDownOutline aria-hidden="true" />
          Recebimentos
        </span>
        {amount(balance.income)}
        <small>
          <span>A receber</span>{' '}
          {loading ? '—' : formatCurrency(balance.receivable)}
        </small>
      </div>
      <div>
        <span>
          <IoArrowUpOutline aria-hidden="true" />
          Despesas
        </span>
        {amount(balance.expense)}
        <small>
          <span>A pagar</span> {loading ? '—' : formatCurrency(balance.payable)}
        </small>
      </div>
    </div>
  );
}

export function DirectionSummary({
  paid,
  open,
  expense,
  loading,
}: {
  paid: number;
  open: number;
  expense: boolean;
  loading: boolean;
}) {
  return (
    <div
      className="finance-summary finance-direction-summary"
      aria-busy={loading}
      aria-label={expense ? 'Resumo de despesas' : 'Resumo de recebimentos'}
    >
      <div>
        <span>{expense ? 'Pago no período' : 'Recebido no período'}</span>
        {loading ? <strong>—</strong> : <Money value={paid} />}
      </div>
      <div>
        <span>{expense ? 'A pagar' : 'A receber'}</span>
        {loading ? <strong>—</strong> : <Money value={open} />}
      </div>
    </div>
  );
}

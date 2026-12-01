import {
  IoCheckmarkOutline,
  IoTimeOutline,
  IoAlertCircleOutline,
  IoRemoveCircleOutline,
} from 'react-icons/io5';
import type { InvoiceStatus } from './types';
import { formatFeeTypeLabel } from './utils';
const labels: Record<InvoiceStatus, string> = {
  PAGO: 'Recebido',
  PENDENTE: 'Pendente',
  VENCIDO: 'Vencido',
  CANCELADO: 'Cancelado',
};
const icons = {
  PAGO: IoCheckmarkOutline,
  PENDENTE: IoTimeOutline,
  VENCIDO: IoAlertCircleOutline,
  CANCELADO: IoRemoveCircleOutline,
};
export function FinancialStatusBadge({
  status,
  expense = false,
}: {
  status: InvoiceStatus;
  expense?: boolean;
}) {
  const Icon = icons[status];
  return (
    <span className={`finance-status finance-status-${status.toLowerCase()}`}>
      <Icon aria-hidden="true" size={15} />
      {status === 'PAGO' && expense ? 'Pago' : labels[status]}
    </span>
  );
}
export const FeeTypeBadge = ({ feeType }: { feeType: string }) => (
  <span>{formatFeeTypeLabel(feeType)}</span>
);

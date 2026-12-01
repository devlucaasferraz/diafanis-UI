import { useRef, useState, type ReactNode, type FormEvent } from 'react';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/features/ui/sheet';
import {
  BrazilianDateInput,
  brazilianDateToIso,
  isoDateToBrazilian,
} from '@/features/ui/brazilian-date-input';
import { PaymentMethod, paymentMethodDefinitions } from './payment-method.enum';
import type {
  Cliente,
  FaturaPayload,
  FinancialDirection,
  Invoice,
  InvoiceStatus,
  PaymentInput,
  Processo,
} from './types';
import {
  decimalFromBR,
  formatCurrency,
  formatDateBR,
  formatDocument,
  formatFeeTypeLabel,
  paymentMethodLabel,
  todayCivil,
} from './utils';
import { UnconfirmedFinancialError } from './api';

export function Drawer({
  title,
  description,
  busy,
  onClose,
  onReturnFocus,
  children,
}: {
  title: string;
  description: string;
  busy: boolean;
  onClose: () => void;
  onReturnFocus: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <SheetContent
        className="prisma-theme financial-drawer"
        overlayClassName="financial-overlay"
        data-busy={busy}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onReturnFocus();
        }}
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription className="sr-only">{description}</SheetDescription>
        {children}
      </SheetContent>
    </Sheet>
  );
}
export function MethodSelect({
  value,
  onChange,
  id = 'finance-payment-method',
}: {
  value: string;
  onChange: (value: PaymentMethod) => void;
  id?: string;
}) {
  return (
    <label htmlFor={id}>
      Forma de pagamento
      <select
        id={id}
        required
        value={value}
        onChange={(e) => onChange(e.target.value as PaymentMethod)}
      >
        <option value="">Selecione</option>
        {paymentMethodDefinitions.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
    </label>
  );
}
interface Common {
  onClose: () => void;
  onReturnFocus: () => void;
}
export function PaymentDrawer({
  invoices,
  direction,
  onClose,
  onReturnFocus,
  onSave,
  onCheck,
  onEdit,
  onDelete,
  onReopen,
  canDelete,
}: {
  invoices: Invoice[];
  direction: FinancialDirection;
  onSave: (payment: PaymentInput) => Promise<void>;
  onCheck: () => Promise<void>;
  onEdit: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => Promise<void>;
  onReopen: (invoice: Invoice) => Promise<void>;
  canDelete: boolean;
} & Common) {
  const [date, setDate] = useState(isoDateToBrazilian(todayCivil()));
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'reopen' | null>(null);
  const lock = useRef(false);
  const expense = direction === 'expense',
    single = invoices.length === 1 ? invoices[0] : null;
  const open = invoices.filter(
    (i) => i.status === 'PENDENTE' || i.status === 'VENCIDO',
  );
  const detail =
    single && (single.status === 'PAGO' || single.status === 'CANCELADO');
  async function perform(action: () => Promise<void>, checking = false) {
    if (lock.current || (!checking && uncertain)) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      if (checking) setUncertain(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
      if (e instanceof UnconfirmedFinancialError) setUncertain(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const iso = brazilianDateToIso(date);
    if (!iso || !method) {
      setError('Informe uma data válida e a forma de pagamento.');
      return;
    }
    void perform(() =>
      onSave({ data_pagamento: iso, forma_pagamento: method }),
    );
  }
  return (
    <Drawer
      title={
        detail
          ? 'Detalhes da cobrança'
          : expense
            ? 'Registrar pagamento'
            : 'Registrar recebimento'
      }
      description="Confira os dados e registre o pagamento integral."
      busy={busy}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      <div className="finance-drawer-client">
        {single
          ? (single.clienteNome ??
            (single.cliente
              ? 'Cliente não carregado'
              : 'Sem cliente vinculado'))
          : `${open.length} cobranças selecionadas`}
      </div>
      <div className="finance-payment-value">
        {formatCurrency(
          (detail ? invoices : open).reduce(
            (sum, i) => sum + Math.round(i.valor * 100),
            0,
          ) / 100,
        )}
      </div>
      {single && (
        <p className="finance-drawer-description">{single.descricao}</p>
      )}
      {detail ? (
        <dl className="finance-details">
          <div>
            <dt>Situação</dt>
            <dd>
              {single.status === 'CANCELADO'
                ? 'Cancelado'
                : expense
                  ? 'Pago'
                  : 'Recebido'}
            </dd>
          </div>
          {single.status === 'PAGO' && (
            <>
              <div>
                <dt>{expense ? 'Pago em' : 'Recebido em'}</dt>
                <dd>{formatDateBR(single.data_pagamento)}</dd>
              </div>
              <div>
                <dt>Forma de pagamento</dt>
                <dd>{paymentMethodLabel(single.forma_pagamento)}</dd>
              </div>
            </>
          )}
          <div>
            <dt>Vencimento</dt>
            <dd>{formatDateBR(single.data_vencimento)}</dd>
          </div>
        </dl>
      ) : (
        <form onSubmit={submit} noValidate>
          <fieldset disabled={busy || uncertain}>
            <label htmlFor="finance-payment-date">
              {expense ? 'Pago em' : 'Recebido em'}
            </label>
            <BrazilianDateInput
              id="finance-payment-date"
              value={date}
              onChange={setDate}
            />
            <MethodSelect value={method} onChange={setMethod} />
          </fieldset>
          <button
            className="finance-primary"
            disabled={busy || uncertain || open.length === 0}
          >
            {busy
              ? 'Salvando…'
              : expense
                ? 'Confirmar pagamento'
                : 'Confirmar recebimento'}
          </button>
        </form>
      )}
      {single && (
        <details className="finance-more-details">
          <summary>Informações da cobrança</summary>
          <dl className="finance-details">
            {single.cliente_tipo_pessoa && (
              <div>
                <dt>Cliente</dt>
                <dd>
                  {single.cliente_tipo_pessoa === 'PJ'
                    ? 'Pessoa jurídica'
                    : 'Pessoa física'}
                </dd>
              </div>
            )}
            {single.cliente_documento && (
              <div>
                <dt>{single.cliente_tipo_pessoa === 'PJ' ? 'CNPJ' : 'CPF'}</dt>
                <dd>
                  {formatDocument(
                    single.cliente_documento,
                    single.cliente_tipo_pessoa,
                  )}
                </dd>
              </div>
            )}
            <div>
              <dt>Tipo</dt>
              <dd>{formatFeeTypeLabel(single.tipo)}</dd>
            </div>
            <div>
              <dt>Processo</dt>
              <dd>
                {single.processoNumero ??
                  (single.processo ? 'Processo vinculado' : 'Não vinculado')}
              </dd>
            </div>
            {!detail && (
              <div>
                <dt>Vencimento</dt>
                <dd>{formatDateBR(single.data_vencimento)}</dd>
              </div>
            )}
          </dl>
        </details>
      )}
      {error && (
        <p role="alert" className="finance-error">
          {error}
        </p>
      )}
      {uncertain && (
        <button
          type="button"
          className="finance-link"
          disabled={busy}
          onClick={() => void perform(onCheck, true)}
        >
          Conferir atualização
        </button>
      )}
      {single && !confirm && (
        <div className="finance-drawer-actions">
          <button disabled={busy || uncertain} onClick={() => onEdit(single)}>
            Editar cobrança
          </button>
          {single.status === 'PAGO' && (
            <button
              disabled={busy || uncertain}
              onClick={() => setConfirm('reopen')}
            >
              Reabrir cobrança
            </button>
          )}
          {canDelete && (
            <button
              disabled={busy || uncertain}
              onClick={() => setConfirm('delete')}
            >
              Excluir
            </button>
          )}
        </div>
      )}
      {confirm && single && (
        <div className="finance-confirm">
          <p>
            {confirm === 'delete'
              ? 'Excluir esta cobrança?'
              : 'Reabrir a cobrança e remover os dados do pagamento registrado?'}
          </p>
          <button
            disabled={busy || uncertain}
            className="finance-primary"
            onClick={() =>
              void perform(() =>
                confirm === 'delete' ? onDelete(single) : onReopen(single),
              )
            }
          >
            {busy
              ? 'Salvando…'
              : confirm === 'delete'
                ? 'Confirmar exclusão'
                : 'Confirmar reabertura'}
          </button>
          <button disabled={busy} onClick={() => setConfirm(null)}>
            Cancelar
          </button>
        </div>
      )}
    </Drawer>
  );
}
export function InvoiceForm({
  invoice,
  direction,
  clients,
  processes,
  referenceError,
  onClose,
  onReturnFocus,
  onSave,
  onCheck,
}: {
  invoice?: Invoice;
  direction: FinancialDirection;
  clients: Cliente[];
  processes: Processo[];
  referenceError: string;
  onSave: (payload: FaturaPayload) => Promise<void>;
  onCheck: () => Promise<void>;
} & Common) {
  const [description, setDescription] = useState(invoice?.descricao ?? '');
  const [amount, setAmount] = useState(
    invoice
      ? invoice.valor.toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : '',
  );
  const [type, setType] = useState(
    invoice?.tipo ?? (direction === 'expense' ? 'DESPESA' : 'CONTRATUAL'),
  );
  const [client, setClient] = useState(invoice?.cliente ?? ''),
    [process, setProcess] = useState(invoice?.processo ?? '');
  const [due, setDue] = useState(
    isoDateToBrazilian(invoice?.data_vencimento ?? todayCivil()),
  );
  const [status, setStatus] = useState<InvoiceStatus>(
    invoice?.status ?? 'PENDENTE',
  );
  const [paidDate, setPaidDate] = useState(
    isoDateToBrazilian(invoice?.data_pagamento ?? todayCivil()),
  );
  const [method, setMethod] = useState<PaymentMethod | ''>(
    invoice?.forma_pagamento ?? '',
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const needsMethod =
    status === 'PAGO' &&
    (invoice?.status !== 'PAGO' || Boolean(invoice?.forma_pagamento));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || uncertain) return;
    const value = decimalFromBR(amount),
      dueISO = brazilianDateToIso(due),
      paidISO = brazilianDateToIso(paidDate);
    if (description.trim().length < 3) {
      setError('Informe uma descrição com pelo menos 3 caracteres.');
      return;
    }
    if (!value) {
      setError('Informe um valor válido em reais, como 1.234,56.');
      return;
    }
    if (!dueISO) {
      setError('Informe uma data de vencimento válida.');
      return;
    }
    if (status === 'PAGO' && (!paidISO || (needsMethod && !method))) {
      setError('Informe a data e a forma de pagamento.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave({
        descricao: description.trim(),
        valor: value,
        tipo: type,
        cliente: client || null,
        processo: process || null,
        status,
        data_vencimento: dueISO,
        data_pagamento: status === 'PAGO' ? paidISO : null,
        forma_pagamento: status === 'PAGO' ? method || null : null,
      });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Não foi possível salvar a cobrança.',
      );
      setUncertain(e instanceof UnconfirmedFinancialError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Drawer
      title={invoice ? 'Editar cobrança' : 'Nova cobrança'}
      description="Informe os dados da cobrança e os vínculos opcionais."
      busy={busy}
      onClose={onClose}
      onReturnFocus={onReturnFocus}
    >
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy || uncertain}>
          <label>
            Descrição
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              minLength={3}
              maxLength={2000}
              autoFocus
            />
          </label>
          <label>
            Cliente
            <select
              value={client}
              onChange={(e) => {
                setClient(e.target.value);
                setProcess('');
              }}
            >
              <option value="">Sem cliente vinculado</option>
              {client && !clients.some((c) => c.id === client) && (
                <option value={client}>
                  {invoice?.clienteNome ?? 'Cliente vinculado'}
                </option>
              )}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                  {c.tipo_pessoa ? ` · ${c.tipo_pessoa}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Processo
            <select
              value={process}
              onChange={(e) => setProcess(e.target.value)}
            >
              <option value="">Sem processo vinculado</option>
              {process && !processes.some((p) => p.id === process) && (
                <option value={process}>
                  {invoice?.processoNumero ?? 'Processo vinculado'}
                </option>
              )}
              {processes
                .filter((p) => !client || p.cliente === client)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.numero_processo}
                  </option>
                ))}
            </select>
          </label>
          {referenceError && <p className="finance-error">{referenceError}</p>}
          <div className="finance-form-grid">
            <label>
              Tipo
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {(direction === 'expense'
                  ? ['DESPESA']
                  : ['CONTRATUAL', 'SUCUMBENCIAL', 'RECEITA']
                ).map((t) => (
                  <option key={t} value={t}>
                    {formatFeeTypeLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Valor (R$)
              <input
                inputMode="decimal"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </label>
          </div>
          <label htmlFor="finance-due-date">Vencimento</label>
          <BrazilianDateInput
            id="finance-due-date"
            value={due}
            onChange={setDue}
          />
          <label>
            Situação
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
            >
              <option value="PENDENTE">Pendente</option>
              <option value="PAGO">
                {direction === 'expense' ? 'Pago' : 'Recebido'}
              </option>
              <option value="VENCIDO">Vencido</option>
              {invoice?.status === 'CANCELADO' && (
                <option value="CANCELADO">Cancelado</option>
              )}
            </select>
          </label>
          {status === 'PAGO' && (
            <>
              <label htmlFor="finance-form-paid-date">Data do pagamento</label>
              <BrazilianDateInput
                id="finance-form-paid-date"
                value={paidDate}
                onChange={setPaidDate}
              />
              {needsMethod ? (
                <MethodSelect value={method} onChange={setMethod} />
              ) : (
                <label>
                  Forma de pagamento
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  >
                    <option value="">Não informada</option>
                    {paymentMethodDefinitions.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="finance-error">
            {error}
          </p>
        )}
        <div className="finance-form-actions">
          <button type="button" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button className="finance-primary" disabled={busy || uncertain}>
            {busy ? 'Salvando…' : 'Salvar cobrança'}
          </button>
        </div>
        {uncertain && (
          <button
            className="finance-link"
            type="button"
            onClick={() =>
              void onCheck().catch(() =>
                setError('Não foi possível conferir. Tente atualizar a lista.'),
              )
            }
          >
            Atualizar lista para conferir
          </button>
        )}
      </form>
    </Drawer>
  );
}

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  IoWalletOutline,
  IoAddOutline,
  IoSearchOutline,
  IoFilterOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoEllipsisHorizontal,
  IoRefreshOutline,
  IoDownloadOutline,
} from 'react-icons/io5';
import { PageHeader } from '@/features/ui/page-header';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/features/ui/dropdown-menu';
import { useAuth } from '@/features/auth/AuthContext';
import { FinancialSummary, DirectionSummary } from './FinancialSummary';
import { FinancialTable } from './FinancialTable';
import { InvoiceForm, PaymentDrawer } from './FinancialDrawer';
import { MonthSelect } from './MonthSelect';
import { ReportDrawer } from './ReportDrawer';
import * as api from './api';
import type {
  Cliente,
  FaturaPayload,
  FinancialDirection,
  Invoice,
  InvoiceFilterTab,
  PaymentInput,
  Processo,
} from './types';
import {
  calculateSummary,
  calculateBalance,
  effectiveStatus,
  formatCurrency,
  formatDateBR,
  formatFeeTypeLabel,
  paymentMethodLabel,
  periodInvoices,
  shiftMonth,
  todayCivil,
} from './utils';
import './financial.css';
const FinancialChart = lazy(() => import('./FinancialChart'));

type Panel =
  | { kind: 'payment'; ids: string[] }
  | { kind: 'form'; id?: string }
  | { kind: 'report' }
  | null;
export function FinancialContainer() {
  const { canDeleteRecords, escritorio } = useAuth();
  const [view, setView] = useState<'overview' | FinancialDirection>('overview');
  const [invoices, setInvoices] = useState<Invoice[]>([]),
    [clients, setClients] = useState<Cliente[]>([]),
    [processes, setProcesses] = useState<Processo[]>([]);
  const [loading, setLoading] = useState(true),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(''),
    [referenceError, setReferenceError] = useState(''),
    [notice, setNotice] = useState('');
  const [direction, setDirection] = useState<FinancialDirection>('income'),
    [month, setMonth] = useState(todayCivil().slice(0, 7));
  const [status, setStatus] = useState<InvoiceFilterTab>('all'),
    [query, setQuery] = useState(''),
    [type, setType] = useState('all'),
    [sort, setSort] = useState('data_vencimento-asc');
  const [selected, setSelected] = useState<string[]>([]),
    [page, setPage] = useState(1),
    [panel, setPanel] = useState<Panel>(null);
  const focus = useRef<HTMLElement | null>(null),
    newButton = useRef<HTMLButtonElement>(null),
    controller = useRef<AbortController | null>(null);
  const names = useMemo(
    () => Object.fromEntries(clients.map((c) => [c.id, c.nome])),
    [clients],
  );
  const load = useCallback(async () => {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setLoading(true);
    setError('');
    const [bills, people, cases] = await Promise.allSettled([
      api.listarFaturas(undefined, c.signal),
      api.listarClientes(c.signal),
      api.listarProcessos(c.signal),
    ]);
    if (c.signal.aborted) return;
    if (bills.status === 'fulfilled') {
      setInvoices(bills.value);
      setLoaded(true);
    } else {
      setError(
        bills.reason instanceof Error
          ? bills.reason.message
          : 'Não foi possível carregar as cobranças.',
      );
    }
    if (people.status === 'fulfilled') setClients(people.value);
    if (cases.status === 'fulfilled') setProcesses(cases.value);
    setReferenceError(
      people.status === 'rejected' || cases.status === 'rejected'
        ? 'Alguns vínculos não puderam ser carregados. Atualize a lista para tentar novamente.'
        : '',
    );
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
    return () => controller.current?.abort();
  }, [load]);
  const namedInvoices = useMemo<Invoice[]>(
    () =>
      invoices.map((i) => {
        const client = clients.find((c) => c.id === i.cliente);
        return {
          ...i,
          cliente_tipo_pessoa:
            i.cliente_tipo_pessoa ??
            client?.tipo_pessoa ??
            (client?.cnpj ? 'PJ' : client?.cpf ? 'PF' : null),
          cliente_documento: i.cliente_documento ?? client?.cnpj ?? client?.cpf,
          clienteNome:
            i.clienteNome ?? (i.cliente ? names[i.cliente] : undefined),
          processoNumero:
            i.processoNumero ??
            processes.find((p) => p.id === i.processo)?.numero_processo,
        };
      }),
    [invoices, names, processes, clients],
  );
  const period = useMemo(
    () => periodInvoices(namedInvoices, direction, month),
    [namedInvoices, direction, month],
  );
  const balance = useMemo(
    () => calculateBalance(namedInvoices, month),
    [namedInvoices, month],
  );
  const summary = useMemo(() => calculateSummary(period), [period]);
  const filtered = useMemo(
    () =>
      period
        .filter((i) => {
          if (status !== 'all' && effectiveStatus(i) !== status) return false;
          if (type !== 'all' && i.tipo !== type) return false;
          const text =
            `${i.descricao} ${i.clienteNome ?? ''} ${i.processoNumero ?? ''} ${i.cliente_documento ?? ''}`.toLocaleLowerCase(
              'pt-BR',
            );
          return text.includes(query.trim().toLocaleLowerCase('pt-BR'));
        })
        .sort((a, b) => {
          const [field, order] = sort.split('-');
          const result =
            field === 'valor'
              ? a.valor - b.valor
              : field === 'descricao'
                ? a.descricao.localeCompare(b.descricao, 'pt-BR')
                : a.data_vencimento.localeCompare(b.data_vencimento);
          return order === 'desc' ? -result : result;
        }),
    [period, status, type, query, sort],
  );
  const pageSize = 10,
    totalPages = Math.max(1, Math.ceil(filtered.length / pageSize)),
    currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const selection = new Set(selected);
  const selectedInvoices = namedInvoices.filter((i) => selection.has(i.id));
  const panelInvoices =
    panel?.kind === 'payment'
      ? panel.ids
          .map((id) => namedInvoices.find((i) => i.id === id))
          .filter((i): i is Invoice => Boolean(i))
      : [];
  const monthOptions = Array.from({ length: 12 }, (_, i) =>
    shiftMonth(todayCivil().slice(0, 7), -i),
  );
  function resetFilters() {
    setStatus('all');
    setQuery('');
    setType('all');
    setPage(1);
    setSelected([]);
  }
  function open(next: Panel) {
    const invoiceId =
      next?.kind === 'form'
        ? next.id
        : next?.kind === 'payment' && next.ids.length === 1
          ? next.ids[0]
          : undefined;
    const rowButton = invoiceId
      ? Array.from(
          document.querySelectorAll<HTMLButtonElement>('.finance-client'),
        ).find((button) => button.dataset.invoiceId === invoiceId)
      : undefined;
    focus.current =
      rowButton ??
      (document.activeElement !== document.body
        ? (document.activeElement as HTMLElement)
        : newButton.current);
    setNotice('');
    setPanel(next);
  }
  function returnFocus() {
    if (focus.current?.isConnected) focus.current.focus();
    else newButton.current?.focus();
  }
  function replace(updated: Invoice) {
    setInvoices((previous) =>
      previous.map((i) => (i.id === updated.id ? updated : i)),
    );
  }
  async function checkInvoices() {
    setInvoices(await api.listarFaturas(names));
  }
  async function save(payload: FaturaPayload) {
    if (panel?.kind !== 'form') return;
    if (panel.id) replace(await api.atualizarFatura(panel.id, payload, names));
    else {
      const created = await api.criarFatura(payload, names);
      setInvoices((previous) => [created, ...previous]);
      setPage(1);
    }
    setPanel(null);
    setNotice('Cobrança salva.');
  }
  async function pay(payment: PaymentInput) {
    if (panel?.kind !== 'payment') return;
    const targets = panelInvoices.filter(
      (i) => i.status === 'PENDENTE' || i.status === 'VENCIDO',
    );
    const results = await Promise.allSettled(
      targets.map((i) =>
        api.atualizarFatura(i.id, { status: 'PAGO', ...payment }, names),
      ),
    );
    const failed: string[] = [],
      ids: string[] = [];
    let uncertain = false;
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') replace(result.value);
      else {
        failed.push(
          `${targets[index].descricao}: ${result.reason instanceof Error ? result.reason.message : 'Não foi possível salvar.'}`,
        );
        ids.push(targets[index].id);
        uncertain ||= result.reason instanceof api.UnconfirmedFinancialError;
      }
    });
    setSelected(ids);
    if (failed.length) {
      const message = `${results.length - failed.length} de ${results.length} confirmadas. ${failed.join(' ')}`;
      throw uncertain
        ? new api.UnconfirmedFinancialError(message)
        : new Error(message);
    }
    setPanel(null);
    setNotice(
      direction === 'expense'
        ? 'Pagamento registrado.'
        : 'Recebimento registrado.',
    );
  }
  async function checkPayment() {
    if (panel?.kind !== 'payment') return;
    const fresh = await Promise.all(
      panel.ids.map((id) => api.obterFaturaPorId(id, names)),
    );
    fresh.forEach(replace);
    const remaining = fresh
      .filter((i) => i.status === 'PENDENTE' || i.status === 'VENCIDO')
      .map((i) => i.id);
    setSelected(remaining);
    if (!remaining.length) {
      setPanel(null);
      setNotice('Atualização conferida.');
    }
  }
  async function remove(invoice: Invoice) {
    await api.deletarFatura(invoice.id);
    setInvoices((old) => old.filter((i) => i.id !== invoice.id));
    setSelected((old) => old.filter((id) => id !== invoice.id));
    setPanel(null);
    setNotice('Cobrança excluída.');
  }
  async function reopen(invoice: Invoice) {
    replace(
      await api.atualizarFatura(
        invoice.id,
        { status: 'PENDENTE', data_pagamento: null, forma_pagamento: null },
        names,
      ),
    );
    setPanel(null);
    setNotice('Cobrança reaberta.');
  }
  function exportCSV() {
    const cell = (value: unknown) =>
      `"${String(value ?? '')
        .replace(/^[=+@\-]/, "'$&")
        .replace(/"/g, '""')}"`;
    const rows = [
      [
        'ID',
        'Cliente',
        'Descrição',
        'Processo',
        'Tipo',
        'Valor',
        'Vencimento',
        'Pagamento',
        'Forma de pagamento',
        'Situação',
      ],
      ...filtered.map((i) => [
        i.id,
        i.clienteNome ?? '',
        i.descricao,
        i.processoNumero ?? '',
        formatFeeTypeLabel(i.tipo),
        i.valor.toFixed(2).replace('.', ','),
        formatDateBR(i.data_vencimento),
        formatDateBR(i.data_pagamento),
        paymentMethodLabel(i.forma_pagamento),
        effectiveStatus(i),
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `financeiro-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  const tabs: { value: InvoiceFilterTab; label: string; count: number }[] = [
    { value: 'all', label: 'Todas', count: summary.totalCount },
    {
      value: 'PAGO',
      label: direction === 'expense' ? 'Pagas' : 'Recebidas',
      count: summary.paidCount,
    },
    { value: 'PENDENTE', label: 'Pendentes', count: summary.pendingCount },
    { value: 'VENCIDO', label: 'Vencidas', count: summary.overdueCount },
    ...(summary.cancelledCount
      ? [
          {
            value: 'CANCELADO' as const,
            label: 'Canceladas',
            count: summary.cancelledCount,
          },
        ]
      : []),
  ];
  return (
    <section
      className="feature-page financial-page"
      aria-labelledby="financial-title"
    >
      <PageHeader
        title="Gestão financeira"
        titleId="financial-title"
        icon={IoWalletOutline}
        actions={
          <>
            <div className="finance-period">
              <MonthSelect
                value={month}
                options={monthOptions}
                onChange={(value) => {
                  setMonth(value);
                  resetFilters();
                }}
              />
            </div>
            <button
              className="finance-secondary"
              disabled={!loaded || loading}
              onClick={() => open({ kind: 'report' })}
              title="Balanço geral e todos os lançamentos do período"
            >
              <IoDownloadOutline size={18} aria-hidden="true" />
              Relatório PDF
            </button>
            <button
              ref={newButton}
              disabled={loading || !loaded}
              className="finance-primary"
              onClick={() => open({ kind: 'form' })}
            >
              <IoAddOutline size={18} aria-hidden="true" />
              Nova cobrança
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="finance-icon-button" aria-label="Mais ações">
                  <IoEllipsisHorizontal size={20} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="prisma-theme">
                <DropdownMenuItem
                  disabled={loading || Boolean(panel)}
                  onSelect={() => void load()}
                >
                  <IoRefreshOutline />
                  Atualizar
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!loaded || loading || view === 'overview'}
                  onSelect={exportCSV}
                >
                  <IoDownloadOutline />
                  Exportar CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
      <nav className="finance-directions" aria-label="Visões do financeiro">
        <button
          aria-pressed={view === 'overview'}
          onClick={() => {
            setView('overview');
            resetFilters();
          }}
        >
          Visão geral
        </button>
        <button
          aria-pressed={view === 'income'}
          onClick={() => {
            setDirection('income');
            setView('income');
            resetFilters();
          }}
        >
          Recebimentos
        </button>
        <button
          aria-pressed={view === 'expense'}
          onClick={() => {
            setDirection('expense');
            setView('expense');
            resetFilters();
          }}
        >
          Despesas
        </button>
      </nav>
      {error && (
        <div role="alert" className="finance-error finance-load-error">
          {error}
          <button
            className="finance-link"
            disabled={loading}
            onClick={() => void load()}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="finance-notice">
          {notice}
        </p>
      )}
      {view === 'overview' ? (
        <>
          <FinancialSummary balance={balance} loading={loading || !loaded} />
          {loaded && !loading ? (
            <Suspense
              fallback={
                <div className="finance-chart-placeholder" role="status">
                  Carregando gráfico…
                </div>
              }
            >
              <FinancialChart invoices={namedInvoices} month={month} />
            </Suspense>
          ) : (
            <div className="finance-chart-placeholder" />
          )}
          <div className="finance-overview-links">
            <button
              onClick={() => {
                setView('income');
                setDirection('income');
                resetFilters();
              }}
            >
              Ver recebimentos <IoChevronForwardOutline aria-hidden="true" />
            </button>
            <button
              onClick={() => {
                setView('expense');
                setDirection('expense');
                resetFilters();
              }}
            >
              Ver despesas <IoChevronForwardOutline aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <>
          <DirectionSummary
            paid={summary.paidAmount}
            open={
              Math.round(
                (summary.pendingAmount + summary.overdueAmount) * 100,
              ) / 100
            }
            expense={direction === 'expense'}
            loading={loading || !loaded}
          />

          <div className="finance-toolbar">
            <div className="finance-tabs" aria-label="Situação das cobranças">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  aria-pressed={status === tab.value}
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                    setSelected([]);
                  }}
                >
                  {tab.label}
                  <span>{tab.count}</span>
                </button>
              ))}
            </div>
            <div className="finance-search">
              <IoSearchOutline aria-hidden="true" />
              <input
                aria-label="Buscar cobranças"
                placeholder="Buscar cliente ou descrição"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                  setSelected([]);
                }}
              />
            </div>
            <details className="finance-filters">
              <summary>
                <IoFilterOutline size={16} aria-hidden="true" />
                Filtros
              </summary>
              <div>
                {direction === 'income' && (
                  <label>
                    Tipo
                    <select
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value);
                        setPage(1);
                        setSelected([]);
                      }}
                    >
                      <option value="all">Todos</option>
                      {['CONTRATUAL', 'SUCUMBENCIAL', 'RECEITA'].map((t) => (
                        <option key={t} value={t}>
                          {formatFeeTypeLabel(t)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Ordenar
                  <select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="data_vencimento-asc">
                      Vencimento próximo
                    </option>
                    <option value="data_vencimento-desc">
                      Vencimento distante
                    </option>
                    <option value="valor-desc">Maior valor</option>
                    <option value="valor-asc">Menor valor</option>
                    <option value="descricao-asc">Descrição (A–Z)</option>
                  </select>
                </label>
              </div>
            </details>
          </div>
          {selected.length > 0 && (
            <div className="finance-bulk">
              <span>
                {selected.length} selecionada{selected.length > 1 ? 's' : ''} ·{' '}
                {formatCurrency(
                  selectedInvoices.reduce(
                    (sum, i) => sum + Math.round(i.valor * 100),
                    0,
                  ) / 100,
                )}
              </span>
              <button onClick={() => open({ kind: 'payment', ids: selected })}>
                {direction === 'expense'
                  ? 'Registrar pagamento'
                  : 'Registrar recebimento'}
              </button>
              <button onClick={() => setSelected([])}>Limpar seleção</button>
            </div>
          )}
          {loading ? (
            <div className="finance-empty" role="status">
              Carregando cobranças…
            </div>
          ) : !loaded ? (
            <div className="finance-empty">
              Não foi possível carregar as cobranças.
            </div>
          ) : filtered.length === 0 ? (
            <div className="finance-empty">
              <IoWalletOutline size={32} aria-hidden="true" />
              <p>
                {query || status !== 'all' || type !== 'all'
                  ? 'Nenhuma cobrança encontrada.'
                  : 'Nenhuma cobrança neste período.'}
              </p>
              {month !== 'all' && (
                <button
                  className="finance-link"
                  onClick={() => {
                    setMonth('all');
                    resetFilters();
                  }}
                >
                  Ver todo o período
                </button>
              )}
            </div>
          ) : (
            <>
              <FinancialTable
                invoices={visible}
                selectedIds={selected}
                setSelected={setSelected}
                direction={direction}
                onOpen={(invoice) =>
                  open({ kind: 'payment', ids: [invoice.id] })
                }
                onEdit={(invoice) => open({ kind: 'form', id: invoice.id })}
              />
              <div className="finance-pagination">
                <span>
                  {(currentPage - 1) * pageSize + 1}–
                  {Math.min(currentPage * pageSize, filtered.length)} de{' '}
                  {filtered.length}
                </span>
                <div>
                  <button
                    aria-label="Página anterior"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <IoChevronBackOutline />
                  </button>
                  <span>
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    aria-label="Próxima página"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    <IoChevronForwardOutline />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
      {panel?.kind === 'report' && (
        <ReportDrawer
          month={month}
          office={
            escritorio?.id ??
            (() => {
              const offices = [
                ...new Set(
                  namedInvoices.map((i) => i.escritorio).filter(Boolean),
                ),
              ];
              return offices.length === 1
                ? (offices[0] ?? undefined)
                : undefined;
            })()
          }
          onClose={() => setPanel(null)}
          onReturnFocus={returnFocus}
        />
      )}
      {panel?.kind === 'form' && (
        <InvoiceForm
          key={panel.id ?? `new-${direction}`}
          invoice={namedInvoices.find((i) => i.id === panel.id)}
          direction={direction}
          clients={clients}
          processes={processes}
          referenceError={referenceError}
          onClose={() => setPanel(null)}
          onReturnFocus={returnFocus}
          onSave={save}
          onCheck={checkInvoices}
        />
      )}
      {panel?.kind === 'payment' && panelInvoices.length > 0 && (
        <PaymentDrawer
          key={panel.ids.join(',')}
          invoices={panelInvoices}
          direction={direction}
          onClose={() => setPanel(null)}
          onReturnFocus={returnFocus}
          onSave={pay}
          onCheck={checkPayment}
          onEdit={(invoice) => setPanel({ kind: 'form', id: invoice.id })}
          onDelete={remove}
          onReopen={reopen}
          canDelete={canDeleteRecords}
        />
      )}
    </section>
  );
}

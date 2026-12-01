import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IoArchiveOutline,
  IoArrowBackOutline,
  IoCheckmarkOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoCloseOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoEllipsisHorizontal,
  IoEyeOutline,
  IoFolderOpenOutline,
  IoImageOutline,
  IoLinkOutline,
  IoLogoWhatsapp,
  IoNotificationsOutline,
  IoOptionsOutline,
  IoSearchOutline,
} from 'react-icons/io5';
import { Bot, Scale } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/features/ui/dropdown-menu';
import { listarHistoricoTriagem, obterArquivoDocumento } from './api';
import type {
  Documento,
  HistoricoTriagemEvent,
  ProcessFilterType,
  TriageCase,
  TriageFilterTab,
} from './types';
import {
  buildWhatsAppUrl,
  computeMetrics,
  formatHistoryEventType,
  formatPhoneBR,
  formatRelativeMessageTime,
  getInitials,
  summarizeCnj,
} from './utils';

interface TriageWorkspaceProps {
  cases: TriageCase[];
  loading: boolean;
  initialCaseId?: string;
  onApproveDocument: (caseId: string, documentId: string) => Promise<void>;
  onOpenRejectModal: (caseId: string, documento: Documento) => void;
  onManualUpload: (
    caseId: string,
    documentId: string,
    file: File
  ) => Promise<void>;
  onOpenLinkProcess: (triageCase: TriageCase) => void;
  onAssumeAttendance: (triageCase: TriageCase) => Promise<void>;
  onResumeBot: (caseId: string) => Promise<void>;
  onRequestCompleteTriage: (triageCase: TriageCase) => void;
  onPreviewDocument: (doc: Documento) => void;
  onOpenClientVault: (clientId: string) => void;
}

const PAGE_SIZE = 8;

function needsTeamAttention(item: TriageCase): boolean {
  return (
    !item.arquivado &&
    !item.conversa_bot.bot_pausado &&
    (item.status_triagem === 'Intervenção Manual' ||
      Boolean(item.conversa_bot.alerta_dificuldade))
  );
}

function caseStatusCopy(item: TriageCase): {
  label: string;
  tone: 'green' | 'amber' | 'neutral';
} {
  if (item.arquivado || item.status_triagem === 'Concluído') {
    return { label: 'Coleta concluída', tone: 'green' };
  }
  if (item.conversa_bot.bot_pausado) {
    return { label: 'Atendimento assumido', tone: 'amber' };
  }
  if (needsTeamAttention(item)) {
    return { label: 'Solicitou ajuda', tone: 'amber' };
  }
  if (item.status_triagem === 'Pronto para Análise') {
    return { label: 'Pronto para análise', tone: 'green' };
  }
  const approved = item.documentos.filter((d) => d.status === 'Aprovado').length;
  return {
    label: `Coleta em andamento · ${approved}/${item.documentos.length}`,
    tone: 'neutral',
  };
}

export function TriageWorkspace({
  cases,
  loading,
  initialCaseId,
  onApproveDocument,
  onOpenRejectModal,
  onManualUpload,
  onOpenLinkProcess,
  onAssumeAttendance,
  onResumeBot,
  onRequestCompleteTriage,
  onPreviewDocument,
  onOpenClientVault,
}: TriageWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<TriageFilterTab>('all');
  const [processFilter, setProcessFilter] = useState<ProcessFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    initialCaseId ?? null
  );
  const [detailOpen, setDetailOpen] = useState(Boolean(initialCaseId));
  const [dismissedAlertId, setDismissedAlertId] = useState<string | null>(null);
  const [uploadTargetDocId, setUploadTargetDocId] = useState<string | null>(
    null
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [assuming, setAssuming] = useState(false);

  const [history, setHistory] = useState<HistoricoTriagemEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (initialCaseId) {
      setSelectedCaseId(initialCaseId);
      setDetailOpen(true);
    }
  }, [initialCaseId]);

  const metrics = useMemo(() => computeMetrics(cases), [cases]);

  const filteredCases = useMemo(() => {
    return cases.filter((item) => {
      if (!showArchived && item.arquivado) return false;
      if (
        statusFilter === 'collection' &&
        item.status_triagem !== 'Coleta em Andamento'
      ) {
        return false;
      }
      if (
        statusFilter === 'ready' &&
        item.status_triagem !== 'Pronto para Análise'
      ) {
        return false;
      }
      if (
        statusFilter === 'manual' &&
        item.status_triagem !== 'Intervenção Manual'
      ) {
        return false;
      }
      if (processFilter === 'leads' && item.processo !== null) return false;
      if (processFilter === 'ongoing' && item.processo === null) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          item.cliente.nome.toLowerCase().includes(q) ||
          (item.cliente.cpf || '').toLowerCase().includes(q) ||
          (item.cliente.cnpj || '').toLowerCase().includes(q) ||
          (item.cliente.telefone || '').includes(q) ||
          item.protocolo.toLowerCase().includes(q) ||
          item.area_motivo.toLowerCase().includes(q) ||
          Boolean(
            item.processo &&
              (item.processo.numero_cnj.toLowerCase().includes(q) ||
                item.processo.vara.toLowerCase().includes(q))
          );
        if (!match) return false;
      }
      return true;
    });
  }, [cases, showArchived, statusFilter, processFilter, searchQuery]);

  // Ordena priorizando quem solicitou ajuda para ficar imediatamente visível.
  const orderedCases = useMemo(() => {
    return [...filteredCases].sort((a, b) => {
      const aUrgent = needsTeamAttention(a) ? 1 : 0;
      const bUrgent = needsTeamAttention(b) ? 1 : 0;
      if (bUrgent !== aUrgent) return bUrgent - aUrgent;
      return 0;
    });
  }, [filteredCases]);

  const totalPages = Math.max(1, Math.ceil(orderedCases.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCases = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return orderedCases.slice(start, start + PAGE_SIZE);
  }, [orderedCases, safePage]);

  const urgentOnPage = useMemo(
    () =>
      statusFilter === 'all' && !searchQuery.trim()
        ? paginatedCases.filter(needsTeamAttention)
        : [],
    [paginatedCases, statusFilter, searchQuery]
  );
  const urgentIds = useMemo(
    () => new Set(urgentOnPage.map((c) => c.id)),
    [urgentOnPage]
  );
  const regularOnPage = useMemo(
    () => paginatedCases.filter((c) => !urgentIds.has(c.id)),
    [paginatedCases, urgentIds]
  );

  const selectedCase = useMemo(
    () => cases.find((item) => item.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  const nextHelpNotification = useMemo(
    () =>
      cases.find(
        (item) =>
          needsTeamAttention(item) &&
          item.id !== selectedCaseId &&
          item.id !== dismissedAlertId
      ) ?? null,
    [cases, selectedCaseId, dismissedAlertId]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, processFilter, searchQuery, showArchived]);

  useEffect(() => {
    if (!selectedCase) {
      setHistory([]);
      setHistoryLoading(false);
      setHistoryError('');
      return;
    }
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError('');
    listarHistoricoTriagem(selectedCase.id, controller.signal)
      .then((events) => {
        if (!controller.signal.aborted) setHistory(events);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setHistory([]);
          setHistoryError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o histórico do atendimento.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });
    return () => controller.abort();
  }, [selectedCase?.id, selectedCase?.updated_at]);

  useEffect(() => {
    if (!selectedCaseId || !window.matchMedia('(max-width: 760px)').matches)
      return;
    if (detailOpen) headingRef.current?.focus();
  }, [selectedCaseId, detailOpen]);

  function selectCase(item: TriageCase) {
    setSelectedCaseId(item.id);
    setDetailOpen(true);
    setDownloadError('');
    setUploadTargetDocId(null);
  }

  function triggerUploadForDoc(docId: string) {
    setUploadTargetDocId(docId);
    fileInputRef.current?.click();
  }

  async function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedCase) return;
    const fallbackDoc =
      selectedCase.documentos.find((d) => d.status !== 'Aprovado') ??
      selectedCase.documentos[0];
    const targetDocId = uploadTargetDocId || fallbackDoc?.id;
    if (!targetDocId) return;
    await onManualUpload(selectedCase.id, targetDocId, file);
    setUploadTargetDocId(null);
  }

  async function handleDownload(doc: Documento) {
    setDownloadingId(doc.id);
    setDownloadError('');
    try {
      const blob = await obterArquivoDocumento(doc.id);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = doc.nome || `${doc.tipo_documento}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível baixar o arquivo selecionado.'
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleAssumeClick() {
    if (!selectedCase) return;
    setAssuming(true);
    try {
      await onAssumeAttendance(selectedCase);
    } finally {
      setAssuming(false);
    }
  }

  const hasActiveFilters =
    statusFilter !== 'all' || processFilter !== 'all' || showArchived;
  const completedRatio =
    metrics.totalActive > 0
      ? Math.round((metrics.readyForAnalysisCount / metrics.totalActive) * 100)
      : 0;
  const rangeStart =
    orderedCases.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, orderedCases.length);

  function renderCaseRow(item: TriageCase) {
    const isSelected = selectedCaseId === item.id;
    const status = caseStatusCopy(item);
    const urgent = needsTeamAttention(item);

    return (
      <button
        key={item.id}
        type="button"
        className={`docs-row-btn${isSelected ? ' is-selected' : ''}`}
        aria-pressed={isSelected}
        onClick={() => selectCase(item)}
      >
        <div className="docs-row-identity">
          <span className="docs-avatar" aria-hidden="true">
            {getInitials(item.cliente.nome)}
          </span>
          <div className="docs-row-text">
            <strong>{item.cliente.nome}</strong>
            <span
              className={`docs-row-status${
                status.tone === 'green'
                  ? ' docs-row-status--green'
                  : status.tone === 'amber'
                    ? ' docs-row-status--amber'
                    : ''
              }`}
            >
              {status.label}
            </span>
          </div>
        </div>
        <span
          className={`docs-row-trailing${
            urgent ? ' docs-row-trailing--amber' : ''
          }`}
          aria-hidden="true"
        >
          {urgent ? (
            <IoNotificationsOutline size={16} />
          ) : (
            <IoChevronForwardOutline size={16} />
          )}
        </span>
      </button>
    );
  }

  const selectedStatus = selectedCase ? caseStatusCopy(selectedCase) : null;
  const showHistoryFirst = Boolean(
    selectedCase &&
      (needsTeamAttention(selectedCase) || selectedCase.conversa_bot.bot_pausado)
  );

  const historySection = selectedCase && (
    <section className="docs-block" aria-label="Histórico do atendimento">
      <div className="docs-block-head">
        <h3>Histórico do atendimento</h3>
        <span className="docs-block-sub">
          {selectedCase.conversa_bot.bot_pausado
            ? 'Bot pausado · equipe no WhatsApp'
            : 'Fluxo do bot ativo'}
        </span>
      </div>

      <ol className="docs-history">
        {selectedCase.conversa_bot.motivo_relatado && (
          <li>
            <span className="docs-history-author">
              {selectedCase.cliente.nome}
            </span>
            <p>{selectedCase.conversa_bot.motivo_relatado}</p>
          </li>
        )}

        {selectedCase.conversa_bot.alerta_dificuldade && (
          <li className="is-alert">
            <span className="docs-history-author">
              {selectedCase.cliente.nome} · solicitou ajuda
            </span>
            <p>{selectedCase.conversa_bot.alerta_dificuldade}</p>
          </li>
        )}

        {selectedCase.conversa_bot.ultima_mensagem && (
          <li>
            <span className="docs-history-author">
              Última mensagem ·{' '}
              {selectedCase.conversa_bot.horario_ultima_mensagem}
            </span>
            <p>{selectedCase.conversa_bot.ultima_mensagem}</p>
          </li>
        )}

        {history.map((evt) => (
          <li
            key={evt.id}
            className={
              evt.tipo === 'BOT_PAUSADO' || evt.tipo === 'DOCUMENTO_APROVADO'
                ? 'is-notice'
                : undefined
            }
          >
            <span className="docs-history-author">
              {formatHistoryEventType(evt.tipo)} ·{' '}
              {formatRelativeMessageTime(evt.created_at)}
            </span>
            {evt.mensagem && <p>{evt.mensagem}</p>}
          </li>
        ))}
      </ol>

      {historyLoading && (
        <p className="docs-form-note" role="status" style={{ marginTop: 12 }}>
          Carregando histórico…
        </p>
      )}
      {historyError && (
        <p className="docs-form-error" role="alert" style={{ marginTop: 12 }}>
          {historyError}
        </p>
      )}

      {!selectedCase.arquivado && (
        <div className="docs-handoff-actions">
          {!selectedCase.conversa_bot.bot_pausado ? (
            <button
              type="button"
              className={`docs-btn ${
                needsTeamAttention(selectedCase)
                  ? 'docs-btn-primary'
                  : 'docs-btn-whatsapp'
              }`}
              disabled={assuming}
              onClick={() => void handleAssumeClick()}
            >
              <IoLogoWhatsapp size={17} aria-hidden="true" />
              {assuming ? 'Assumindo atendimento…' : 'Assumir atendimento'}
            </button>
          ) : (
            <>
              {selectedCase.cliente.telefone && (
                <a
                  className="docs-btn docs-btn-whatsapp"
                  href={buildWhatsAppUrl(
                    selectedCase.cliente.telefone,
                    `Olá ${selectedCase.cliente.nome.split(' ')[0]}, sou da equipe Diafanís e estou continuando seu atendimento sobre ${selectedCase.area_motivo} (${selectedCase.protocolo}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IoLogoWhatsapp size={17} aria-hidden="true" />
                  Abrir no WhatsApp
                </a>
              )}
              <button
                type="button"
                className="docs-btn docs-btn-ghost"
                onClick={() => void onResumeBot(selectedCase.id)}
              >
                <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
                Retomar bot
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );

  const documentsSection = selectedCase && (
    <section className="docs-block" aria-label="Documentos da coleta">
      <div className="docs-block-head">
        <h3>Documentos</h3>
        <span className="docs-block-sub">
          {
            selectedCase.documentos.filter((d) => d.status === 'Aprovado')
              .length
          }{' '}
          de {selectedCase.documentos.length} aprovados
        </span>
      </div>

      {downloadError && (
        <p role="alert" className="docs-inline-error">
          {downloadError}
        </p>
      )}

      {selectedCase.documentos.map((doc) => {
        const hasFile = Boolean(doc.url_arquivo);
        const FileIcon =
          doc.formato === 'image' ? IoImageOutline : IoDocumentTextOutline;

        return (
          <div key={doc.id} className="docs-file-row">
            <FileIcon
              size={22}
              className="docs-file-glyph"
              aria-hidden="true"
            />
            <div className="docs-file-body">
              <strong>{doc.tipo_documento}</strong>
              <div className="docs-file-sub">
                <span
                  className={`docs-file-state${
                    doc.status === 'Aprovado'
                      ? ' docs-file-state--approved'
                      : doc.status === 'Reprovado/Ilegível'
                        ? ' docs-file-state--rejected'
                        : doc.status === 'Em Análise'
                          ? ' docs-file-state--review'
                          : ''
                  }`}
                >
                  {doc.status === 'Aprovado' && (
                    <IoCheckmarkOutline size={14} aria-hidden="true" />
                  )}
                  {doc.status}
                </span>
                {hasFile && <span>{doc.nome}</span>}
                {doc.tamanho && <span>{doc.tamanho}</span>}
              </div>
              {doc.motivo_reprovacao && (
                <p className="docs-file-rejection">{doc.motivo_reprovacao}</p>
              )}
            </div>

            <div className="docs-file-actions">
              {hasFile && (
                <>
                  <button
                    type="button"
                    className="docs-file-icon-btn"
                    aria-label={`Visualizar ${doc.tipo_documento}`}
                    title="Visualizar documento"
                    onClick={() => onPreviewDocument(doc)}
                  >
                    <IoEyeOutline size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="docs-file-icon-btn"
                    aria-label={`Baixar ${doc.tipo_documento}`}
                    title="Baixar documento"
                    disabled={downloadingId === doc.id}
                    onClick={() => void handleDownload(doc)}
                  >
                    <IoDownloadOutline size={17} aria-hidden="true" />
                  </button>
                </>
              )}

              {doc.status === 'Em Análise' && (
                <button
                  type="button"
                  className="docs-btn docs-btn-sm docs-btn-whatsapp"
                  aria-label={`Aprovar ${doc.tipo_documento}`}
                  onClick={() =>
                    void onApproveDocument(selectedCase.id, doc.id)
                  }
                >
                  Aprovar
                </button>
              )}

              {!hasFile && doc.status === 'Pendente' && (
                <button
                  type="button"
                  className="docs-btn docs-btn-sm"
                  aria-label={`Anexar arquivo para ${doc.tipo_documento}`}
                  onClick={() => triggerUploadForDoc(doc.id)}
                >
                  <IoCloudUploadOutline size={15} aria-hidden="true" />
                  Anexar
                </button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="docs-icon-btn"
                    aria-label={`Mais ações para ${doc.tipo_documento}`}
                  >
                    <IoEllipsisHorizontal size={18} aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="prisma-theme" align="end">
                  {doc.status !== 'Aprovado' && (
                    <DropdownMenuItem
                      onSelect={() =>
                        void onApproveDocument(selectedCase.id, doc.id)
                      }
                    >
                      <IoCheckmarkOutline
                        className="mr-2"
                        size={16}
                        aria-hidden="true"
                      />
                      Aprovar {doc.tipo_documento}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onSelect={() => triggerUploadForDoc(doc.id)}
                  >
                    <IoCloudUploadOutline
                      className="mr-2"
                      size={16}
                      aria-hidden="true"
                    />
                    Anexar arquivo
                  </DropdownMenuItem>
                  {doc.status !== 'Reprovado/Ilegível' && (
                    <DropdownMenuItem
                      onSelect={() => onOpenRejectModal(selectedCase.id, doc)}
                    >
                      <IoCloseOutline
                        className="mr-2"
                        size={16}
                        aria-hidden="true"
                      />
                      Reprovar {doc.tipo_documento}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        );
      })}
    </section>
  );

  return (
    <section aria-label="Triagem e coleta de documentos">
      {nextHelpNotification && (
        <div className="docs-help-toast" role="status">
          <button
            type="button"
            className="docs-help-toast-main"
            onClick={() => selectCase(nextHelpNotification)}
          >
            <IoNotificationsOutline size={20} aria-hidden="true" />
            <div>
              <strong>{nextHelpNotification.cliente.nome} precisa de ajuda</strong>
              <span>
                {nextHelpNotification.conversa_bot.alerta_dificuldade ||
                  'O cliente solicitou atendimento à equipe.'}
              </span>
            </div>
          </button>
          <button
            type="button"
            className="docs-icon-btn"
            aria-label="Dispensar notificação"
            onClick={() => setDismissedAlertId(nextHelpNotification.id)}
          >
            <IoCloseOutline size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        className="docs-workspace"
        data-detail-open={detailOpen && Boolean(selectedCase)}
      >
        <aside className="docs-sidebar" aria-label="Fila de triagens">
          <div className="docs-sidebar-tools">
            <label className="docs-search">
              <IoSearchOutline size={17} aria-hidden="true" />
              <input
                type="text"
                aria-label="Buscar triagens"
                placeholder="Buscar cliente ou protocolo"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="docs-filter-trigger"
                  aria-label="Filtros de triagem"
                  title="Filtros"
                >
                  <IoOptionsOutline size={18} aria-hidden="true" />
                  {hasActiveFilters && (
                    <span className="docs-filter-dot" aria-hidden="true" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="prisma-theme docs-filter-popover"
                align="end"
                aria-label="Filtros de triagem"
              >
                <div className="docs-filter-group" role="group" aria-label="Situação">
                  {(
                    [
                      ['all', 'Todas as coletas', metrics.totalActive],
                      ['manual', 'Precisam de ajuda', metrics.manualInterventionCount],
                      ['ready', 'Prontos para análise', metrics.readyForAnalysisCount],
                      ['collection', 'Em coleta', metrics.inCollectionCount],
                    ] as const
                  ).map(([id, label, count]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={statusFilter === id}
                      onClick={() => setStatusFilter(id)}
                    >
                      {label}
                      <span>{count}</span>
                    </button>
                  ))}
                </div>

                <label>
                  Fase processual
                  <select
                    aria-label="Filtrar por fase processual"
                    value={processFilter}
                    onChange={(e) =>
                      setProcessFilter(e.target.value as ProcessFilterType)
                    }
                  >
                    <option value="all">Todas as fases</option>
                    <option value="leads">
                      Pré-processual ({metrics.leadsCount})
                    </option>
                    <option value="ongoing">
                      Processo vinculado ({metrics.ongoingCount})
                    </option>
                  </select>
                </label>

                <label className="docs-filter-check">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  <span>Mostrar concluídas ({metrics.archivedCount})</span>
                </label>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="docs-inline-link"
                    style={{ textAlign: 'left' }}
                    onClick={() => {
                      setStatusFilter('all');
                      setProcessFilter('all');
                      setShowArchived(false);
                    }}
                  >
                    Limpar filtros
                  </button>
                )}
              </PopoverContent>
            </Popover>
          </div>

          <div className="docs-list">
            {loading ? (
              <p className="docs-state-text" role="status">
                Carregando coletas…
              </p>
            ) : paginatedCases.length === 0 ? (
              <p className="docs-state-text">
                {cases.length === 0
                  ? 'Nenhuma coleta cadastrada.'
                  : 'Nenhuma triagem encontrada para este filtro.'}
              </p>
            ) : (
              <>
                {urgentOnPage.length > 0 && (
                  <section aria-label="Precisam de ajuda">
                    <h2 className="docs-group-title docs-group-title--attention">
                      Precisam de ajuda
                    </h2>
                    {urgentOnPage.map(renderCaseRow)}
                  </section>
                )}

                {regularOnPage.length > 0 && (
                  <section aria-label="Coletas">
                    {urgentOnPage.length > 0 && (
                      <h2 className="docs-group-title">Coletas</h2>
                    )}
                    {regularOnPage.map(renderCaseRow)}
                  </section>
                )}
              </>
            )}
          </div>

          {!loading && metrics.totalActive > 0 && (
            <div className="docs-collection-summary">
              <div className="docs-collection-summary-head">
                <span>Coletas ativas</span>
                <span>{metrics.totalActive}</span>
              </div>
              <div className="docs-progress-track" aria-hidden="true">
                <div
                  className="docs-progress-fill"
                  style={{ width: `${completedRatio}%` }}
                />
              </div>
              <div className="docs-collection-summary-counts">
                <strong data-testid="metric-ready-analysis">
                  {metrics.readyForAnalysisCount}{' '}
                  {metrics.readyForAnalysisCount === 1 ? 'pronto' : 'prontos'}
                </strong>
                <span data-testid="metric-in-collection">
                  {metrics.inCollectionCount} em coleta
                </span>
                <span data-testid="metric-manual-intervention">
                  {metrics.manualInterventionCount} ajuda
                </span>
              </div>
            </div>
          )}

          {orderedCases.length > PAGE_SIZE && (
            <footer className="docs-pagination">
              <span>
                {rangeStart}–{rangeEnd} de {orderedCases.length}
              </span>
              <div>
                <button
                  type="button"
                  className="docs-icon-btn"
                  aria-label="Anterior"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <IoChevronBackOutline size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="docs-icon-btn"
                  aria-label="Próximo"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  <IoChevronForwardOutline size={15} aria-hidden="true" />
                </button>
              </div>
            </footer>
          )}
        </aside>

        <section className="docs-detail" aria-label="Detalhes da triagem">
          {!selectedCase ? (
            <div className="docs-empty">
              <IoDocumentTextOutline size={36} aria-hidden="true" />
              <h2>O bot organiza. Você conduz.</h2>
              <p>
                Selecione um cliente ao lado para conferir documentos, ler o
                histórico ou assumir o atendimento pelo WhatsApp.
              </p>
            </div>
          ) : (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                data-testid="manual-file-input"
                className="sr-only"
                onChange={(e) => void handleFileInputChange(e)}
              />

              <button
                type="button"
                className="docs-back"
                onClick={() => setDetailOpen(false)}
              >
                <IoArrowBackOutline aria-hidden="true" />
                Voltar
              </button>

              <header className="docs-detail-header">
                <div className="docs-detail-person">
                  <span className="docs-avatar" aria-hidden="true">
                    {getInitials(selectedCase.cliente.nome)}
                  </span>
                  <div>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {selectedCase.cliente.nome}
                    </h2>
                    <div className="docs-detail-meta">
                      <span>{selectedCase.area_motivo}</span>
                      <span>{selectedCase.protocolo}</span>
                      {selectedCase.cliente.telefone && (
                        <span>
                          {formatPhoneBR(selectedCase.cliente.telefone)}
                        </span>
                      )}
                      {selectedCase.processo && (
                        <span
                          className="inline-flex items-center gap-1"
                          title={`${selectedCase.processo.numero_cnj} — ${selectedCase.processo.vara}`}
                        >
                          <Scale
                            size={12}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          {summarizeCnj(selectedCase.processo.numero_cnj)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="docs-detail-right">
                  {selectedStatus && (
                    <span
                      className={`docs-status-label${
                        selectedStatus.tone === 'green'
                          ? ' docs-status-label--green'
                          : selectedStatus.tone === 'amber'
                            ? ' docs-status-label--amber'
                            : ''
                      }`}
                    >
                      {selectedStatus.label}
                    </span>
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="docs-icon-btn"
                        aria-label="Ações da coleta"
                      >
                        <IoEllipsisHorizontal size={19} aria-hidden="true" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="prisma-theme" align="end">
                      <DropdownMenuItem
                        onSelect={() =>
                          onOpenClientVault(selectedCase.cliente.id)
                        }
                      >
                        <IoFolderOpenOutline
                          className="mr-2"
                          size={16}
                          aria-hidden="true"
                        />
                        Acervo do cliente
                      </DropdownMenuItem>
                      {!selectedCase.processo && (
                        <DropdownMenuItem
                          onSelect={() => onOpenLinkProcess(selectedCase)}
                        >
                          <IoLinkOutline
                            className="mr-2"
                            size={16}
                            aria-hidden="true"
                          />
                          Vincular processo
                        </DropdownMenuItem>
                      )}
                      {!selectedCase.arquivado && (
                        <DropdownMenuItem
                          onSelect={() => onRequestCompleteTriage(selectedCase)}
                        >
                          <IoArchiveOutline
                            className="mr-2"
                            size={16}
                            aria-hidden="true"
                          />
                          Concluir triagem
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </header>

              {showHistoryFirst ? (
                <>
                  {historySection}
                  {documentsSection}
                </>
              ) : (
                <>
                  {documentsSection}
                  {historySection}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  );
}

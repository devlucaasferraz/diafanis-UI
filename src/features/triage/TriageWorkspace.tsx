import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IoAlertCircleOutline,
  IoArchiveOutline,
  IoArrowBackOutline,
  IoCheckmarkCircleOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoCloseCircleOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoEyeOutline,
  IoFolderOpenOutline,
  IoImageOutline,
  IoLinkOutline,
  IoLogoWhatsapp,
  IoNotificationsOutline,
  IoSearchOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import { Bot, Scale } from 'lucide-react';
import { DocumentPreview } from './DocumentPreview';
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
  formatPhoneBR,
  formatRelativeMessageTime,
  formatHistoryEventType,
  getInitials,
  summarizeCnj,
} from './utils';

interface TriageWorkspaceProps {
  cases: TriageCase[];
  loading: boolean;
  onApproveDocument: (caseId: string, documentId: string) => Promise<void>;
  onOpenRejectModal: (caseId: string, documento: Documento) => void;
  onManualUpload: (
    caseId: string,
    documentId: string,
    file: File
  ) => Promise<void>;
  onOpenLinkProcess: (triageCase: TriageCase) => void;
  onToggleBotPause: (
    caseId: string,
    paused: boolean,
    openWhatsApp?: boolean
  ) => Promise<void>;
  onRequestCompleteTriage: (triageCase: TriageCase) => void;
  onOpenClientVault: (clientId: string) => void;
}

const PAGE_SIZE = 6;

function statusVariant(status: TriageCase['status_triagem']) {
  if (status === 'Pronto para Análise' || status === 'Concluído') return 'ready';
  if (status === 'Intervenção Manual') return 'attention';
  return 'neutral';
}

function docStatusVariant(status: Documento['status']) {
  if (status === 'Aprovado') return 'approved';
  if (status === 'Reprovado/Ilegível') return 'rejected';
  if (status === 'Em Análise') return 'attention';
  return 'neutral';
}

export function TriageWorkspace({
  cases,
  loading,
  onApproveDocument,
  onOpenRejectModal,
  onManualUpload,
  onOpenLinkProcess,
  onToggleBotPause,
  onRequestCompleteTriage,
  onOpenClientVault,
}: TriageWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<TriageFilterTab>('all');
  const [processFilter, setProcessFilter] = useState<ProcessFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [uploadTargetDocId, setUploadTargetDocId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');

  const [history, setHistory] = useState<HistoricoTriagemEvent[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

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
        const matchName = item.cliente.nome.toLowerCase().includes(q);
        const matchCpf = (item.cliente.cpf || '').toLowerCase().includes(q);
        const matchCnpj = (item.cliente.cnpj || '').toLowerCase().includes(q);
        const matchPhone = (item.cliente.telefone || '').toLowerCase().includes(q);
        const matchProtocol = item.protocolo.toLowerCase().includes(q);
        const matchArea = item.area_motivo.toLowerCase().includes(q);
        const matchProcess = item.processo
          ? item.processo.numero_cnj.toLowerCase().includes(q) ||
            item.processo.vara.toLowerCase().includes(q)
          : false;
        if (
          !matchName &&
          !matchCpf &&
          !matchCnpj &&
          !matchPhone &&
          !matchProtocol &&
          !matchArea &&
          !matchProcess
        ) {
          return false;
        }
      }
      return true;
    });
  }, [cases, showArchived, statusFilter, processFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCases = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCases.slice(start, start + PAGE_SIZE);
  }, [filteredCases, safePage]);

  const selectedCase = useMemo(
    () => cases.find((item) => item.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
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
              : 'Não foi possível carregar o histórico completo desta triagem.'
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });

    return () => controller.abort();
  }, [selectedCase?.id, selectedCase?.updated_at]);

  useEffect(() => {
    if (!selectedCaseId || !window.matchMedia('(max-width: 760px)').matches) return;
    if (detailOpen) headingRef.current?.focus();
  }, [selectedCaseId, detailOpen]);

  function selectCase(item: TriageCase) {
    setSelectedCaseId(item.id);
    setDetailOpen(true);
    setPreviewDocId(null);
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

  const rangeStart = filteredCases.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredCases.length);

  return (
    <section aria-label="Triagem e coleta de documentos">
      <div className="documents-metrics">
        <button
          type="button"
          className="documents-metric"
          aria-pressed={statusFilter === 'collection'}
          onClick={() =>
            setStatusFilter((current) =>
              current === 'collection' ? 'all' : 'collection'
            )
          }
        >
          <span className="documents-metric-label">
            <IoTimeOutline size={15} aria-hidden="true" />
            Em coleta
          </span>
          <strong
            className="documents-metric-value"
            data-testid="metric-in-collection"
          >
            {metrics.inCollectionCount}
          </strong>
        </button>

        <button
          type="button"
          className="documents-metric documents-metric--ready"
          aria-pressed={statusFilter === 'ready'}
          onClick={() =>
            setStatusFilter((current) => (current === 'ready' ? 'all' : 'ready'))
          }
        >
          <span className="documents-metric-label">
            <IoCheckmarkCircleOutline size={15} aria-hidden="true" />
            Prontos para análise
          </span>
          <strong
            className="documents-metric-value"
            data-testid="metric-ready-analysis"
          >
            {metrics.readyForAnalysisCount}
          </strong>
        </button>

        <button
          type="button"
          className="documents-metric documents-metric--attention"
          aria-pressed={statusFilter === 'manual'}
          onClick={() =>
            setStatusFilter((current) => (current === 'manual' ? 'all' : 'manual'))
          }
        >
          <span className="documents-metric-label">
            <IoNotificationsOutline size={15} aria-hidden="true" />
            Intervenção manual
          </span>
          <strong
            className="documents-metric-value"
            data-testid="metric-manual-intervention"
          >
            {metrics.manualInterventionCount}
          </strong>
        </button>
      </div>

      <div className="documents-toolbar">
        <div
          className="documents-filter-tabs"
          role="tablist"
          aria-label="Filtrar triagens por situação"
        >
          {(
            [
              ['all', `Todos (${metrics.totalActive})`],
              ['collection', `Em coleta (${metrics.inCollectionCount})`],
              ['ready', `Prontos (${metrics.readyForAnalysisCount})`],
              ['manual', `Intervenção manual (${metrics.manualInterventionCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={statusFilter === id}
              onClick={() => setStatusFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="documents-toolbar-controls">
          <label className="documents-search">
            <IoSearchOutline size={16} aria-hidden="true" />
            <input
              type="text"
              aria-label="Buscar triagens"
              placeholder="Buscar cliente, protocolo ou CNJ"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>

          <select
            aria-label="Filtrar por fase processual"
            className="documents-select"
            value={processFilter}
            onChange={(e) =>
              setProcessFilter(e.target.value as ProcessFilterType)
            }
          >
            <option value="all">Todas as fases</option>
            <option value="leads">Pré-processual ({metrics.leadsCount})</option>
            <option value="ongoing">
              Processo vinculado ({metrics.ongoingCount})
            </option>
          </select>

          <label className="documents-toggle">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            <span>Concluídas ({metrics.archivedCount})</span>
          </label>
        </div>
      </div>

      <div
        className="documents-workspace"
        data-detail-open={detailOpen && Boolean(selectedCase)}
      >
        <aside className="documents-sidebar" aria-label="Fila de triagens">
          {loading ? (
            <p className="documents-state" role="status">
              Carregando triagens…
            </p>
          ) : paginatedCases.length === 0 ? (
            <p className="documents-state">
              {cases.length === 0
                ? 'Nenhuma sessão de coleta cadastrada.'
                : 'Nenhuma triagem encontrada para os filtros atuais.'}
            </p>
          ) : (
            <>
              <div className="documents-list">
                {paginatedCases.map((item) => {
                  const isSelected = selectedCaseId === item.id;
                  const approvedCount = item.documentos.filter(
                    (d) => d.status === 'Aprovado'
                  ).length;
                  const totalDocs = item.documentos.length;
                  const variant = statusVariant(item.status_triagem);
                  const needsHelp =
                    item.status_triagem === 'Intervenção Manual' ||
                    Boolean(item.conversa_bot.alerta_dificuldade);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`documents-list-item${isSelected ? ' is-selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => selectCase(item)}
                    >
                      <div className="documents-list-person">
                        <span className="documents-avatar" aria-hidden="true">
                          {getInitials(item.cliente.nome)}
                        </span>
                        <div className="documents-list-meta">
                          <strong>{item.cliente.nome}</strong>
                          <small>
                            {item.area_motivo} · {approvedCount}/{totalDocs} aprovados
                          </small>
                          <span
                            className={`documents-status-text documents-status-text--${variant}`}
                          >
                            {item.conversa_bot.bot_pausado
                              ? 'Atendimento humano'
                              : item.status_triagem}
                          </span>
                        </div>
                      </div>
                      <span className="documents-list-trailing" aria-hidden="true">
                        {needsHelp ? (
                          <IoNotificationsOutline
                            size={16}
                            style={{ color: '#e4c491' }}
                          />
                        ) : (
                          <IoChevronForwardOutline size={16} />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredCases.length > PAGE_SIZE && (
                <footer className="documents-pagination">
                  <span>
                    Mostrando {rangeStart}–{rangeEnd} de {filteredCases.length}{' '}
                    atendimentos
                  </span>
                  <div className="documents-pagination-controls">
                    <button
                      type="button"
                      className="docs-icon-button"
                      aria-label="Anterior"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      <IoChevronBackOutline size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="docs-icon-button"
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
            </>
          )}
        </aside>

        <section className="documents-detail" aria-label="Detalhes da triagem">
          {!selectedCase ? (
            <div className="documents-empty">
              <IoDocumentTextOutline size={38} aria-hidden="true" />
              <h2>O bot organiza. Você conduz.</h2>
              <p>
                Selecione uma coleta ao lado para revisar documentos, acompanhar o histórico
                do bot ou assumir o atendimento pelo WhatsApp.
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
                className="documents-back"
                onClick={() => setDetailOpen(false)}
              >
                <IoArrowBackOutline aria-hidden="true" />
                Voltar
              </button>

              <header className="documents-detail-header">
                <div className="documents-detail-identity">
                  <span className="documents-avatar" aria-hidden="true">
                    {getInitials(selectedCase.cliente.nome)}
                  </span>
                  <div>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {selectedCase.cliente.nome}
                    </h2>
                    <div className="documents-detail-sub">
                      <span>{selectedCase.protocolo}</span>
                      <span>{selectedCase.area_motivo}</span>
                      {selectedCase.cliente.telefone && (
                        <span>{formatPhoneBR(selectedCase.cliente.telefone)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="documents-detail-header-actions">
                  <span
                    className={`documents-pill documents-pill--${statusVariant(
                      selectedCase.status_triagem
                    )}`}
                  >
                    {selectedCase.status_triagem}
                  </span>

                  {selectedCase.processo ? (
                    <span
                      className="documents-pill"
                      title={`${selectedCase.processo.numero_cnj} — ${selectedCase.processo.vara}`}
                    >
                      <Scale size={13} strokeWidth={1.5} aria-hidden="true" />
                      {summarizeCnj(selectedCase.processo.numero_cnj)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="docs-button docs-button-sm"
                      onClick={() => onOpenLinkProcess(selectedCase)}
                    >
                      <IoLinkOutline size={15} aria-hidden="true" />
                      Vincular processo
                    </button>
                  )}

                  <button
                    type="button"
                    className="docs-button docs-button-sm"
                    onClick={() => onOpenClientVault(selectedCase.cliente.id)}
                  >
                    <IoFolderOpenOutline size={15} aria-hidden="true" />
                    Acervo do cliente
                  </button>
                </div>
              </header>

              {/* Bloco de Atendimento & Bot */}
              <section className="documents-section" aria-label="Histórico do atendimento">
                <div className="documents-section-heading">
                  <h3>
                    <Bot size={17} strokeWidth={1.5} aria-hidden="true" />
                    Histórico do atendimento
                  </h3>
                  <span
                    className={`documents-pill${
                      selectedCase.conversa_bot.bot_pausado
                        ? ' documents-pill--attention'
                        : ''
                    }`}
                  >
                    {selectedCase.conversa_bot.bot_pausado
                      ? 'Atendimento humano (bot pausado)'
                      : 'Integrado ao bot'}
                  </span>
                </div>

                {selectedCase.conversa_bot.alerta_dificuldade && (
                  <div className="documents-alert-box" role="status">
                    <IoAlertCircleOutline size={17} aria-hidden="true" />
                    <div>
                      <strong>Cliente solicitou ajuda:</strong>{' '}
                      {selectedCase.conversa_bot.alerta_dificuldade}
                    </div>
                  </div>
                )}

                <ol className="documents-timeline">
                  {selectedCase.conversa_bot.motivo_relatado && (
                    <li>
                      <div className="documents-timeline-meta">
                        <span>{selectedCase.cliente.nome}</span>
                        <span>Relato inicial</span>
                      </div>
                      <p>{selectedCase.conversa_bot.motivo_relatado}</p>
                    </li>
                  )}
                  {selectedCase.conversa_bot.ultima_mensagem && (
                    <li
                      className={
                        selectedCase.conversa_bot.bot_pausado
                          ? 'is-highlight'
                          : undefined
                      }
                    >
                      <div className="documents-timeline-meta">
                        <span>Última interação</span>
                        <span>
                          {selectedCase.conversa_bot.horario_ultima_mensagem}
                        </span>
                      </div>
                      <p>{selectedCase.conversa_bot.ultima_mensagem}</p>
                    </li>
                  )}
                  {history.map((evt) => (
                    <li
                      key={evt.id}
                      className={
                        evt.tipo === 'BOT_PAUSADO' || evt.tipo === 'DOCUMENTO_APROVADO'
                          ? 'is-highlight'
                          : undefined
                      }
                    >
                      <div className="documents-timeline-meta">
                        <span>{formatHistoryEventType(evt.tipo)}</span>
                        <span>{formatRelativeMessageTime(evt.created_at)}</span>
                      </div>
                      {evt.mensagem && <p>{evt.mensagem}</p>}
                    </li>
                  ))}
                </ol>

                {historyLoading && (
                  <p className="documents-preview-state" role="status">
                    Carregando registros do atendimento…
                  </p>
                )}
                {historyError && (
                  <p className="documents-preview-error" role="alert">
                    {historyError}
                  </p>
                )}

                <div className="documents-bot-actions">
                  {!selectedCase.conversa_bot.bot_pausado ? (
                    <button
                      type="button"
                      className="docs-button docs-button-whatsapp"
                      onClick={() =>
                        void onToggleBotPause(selectedCase.id, true, true)
                      }
                    >
                      <IoLogoWhatsapp size={17} aria-hidden="true" />
                      Assumir atendimento
                    </button>
                  ) : (
                    <>
                      {selectedCase.cliente.telefone && (
                        <a
                          className="docs-button docs-button-whatsapp"
                          href={buildWhatsAppUrl(
                            selectedCase.cliente.telefone,
                            `Olá ${selectedCase.cliente.nome.split(' ')[0]}, estou assumindo seu atendimento sobre ${selectedCase.area_motivo} (${selectedCase.protocolo}) pelo escritório Diafanís.`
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
                        className="docs-button"
                        onClick={() =>
                          void onToggleBotPause(selectedCase.id, false, false)
                        }
                      >
                        <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
                        Retomar bot
                      </button>
                    </>
                  )}
                </div>
              </section>

              {/* Checklist de Documentos da Coleta */}
              <section className="documents-section" aria-label="Documentos solicitados">
                <div className="documents-section-heading">
                  <h3>
                    <IoDocumentTextOutline size={17} aria-hidden="true" />
                    Documentos da coleta ({selectedCase.documentos.length})
                  </h3>
                  <span className="documents-section-note">
                    {
                      selectedCase.documentos.filter(
                        (d) => d.status === 'Aprovado'
                      ).length
                    }{' '}
                    aprovados · ficam salvos no acervo do cliente
                  </span>
                </div>

                {downloadError && (
                  <div role="alert" className="documents-banner documents-banner-error">
                    <span>{downloadError}</span>
                  </div>
                )}

                <div className="documents-file-list">
                  {selectedCase.documentos.map((doc) => {
                    const hasFile = Boolean(doc.url_arquivo);
                    const isPreviewOpen = previewDocId === doc.id;
                    const FileIcon =
                      doc.formato === 'image'
                        ? IoImageOutline
                        : IoDocumentTextOutline;
                    const variant = docStatusVariant(doc.status);

                    return (
                      <article key={doc.id} className="documents-file-card">
                        <div className="documents-file-row">
                          <div className="documents-file-main">
                            <span className="documents-file-icon" aria-hidden="true">
                              <FileIcon size={20} />
                            </span>
                            <div className="documents-file-info">
                              <strong>{doc.tipo_documento}</strong>
                              <div className="documents-file-sub">
                                <span
                                  className={`documents-pill documents-pill--${variant}`}
                                >
                                  {doc.status}
                                </span>
                                <span>{doc.nome}</span>
                                {doc.tamanho && <span>{doc.tamanho}</span>}
                              </div>
                              {doc.motivo_reprovacao && (
                                <p className="documents-file-rejection">
                                  Motivo da reprovação: {doc.motivo_reprovacao}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="documents-file-actions">
                            {hasFile && (
                              <>
                                <button
                                  type="button"
                                  className="docs-icon-button"
                                  aria-label={
                                    isPreviewOpen
                                      ? `Fechar prévia de ${doc.tipo_documento}`
                                      : `Visualizar ${doc.tipo_documento}`
                                  }
                                  title={
                                    isPreviewOpen
                                      ? 'Fechar prévia'
                                      : 'Visualizar documento'
                                  }
                                  aria-pressed={isPreviewOpen}
                                  onClick={() =>
                                    setPreviewDocId((current) =>
                                      current === doc.id ? null : doc.id
                                    )
                                  }
                                >
                                  <IoEyeOutline size={16} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="docs-icon-button"
                                  aria-label={`Baixar ${doc.tipo_documento}`}
                                  title="Baixar documento"
                                  disabled={downloadingId === doc.id}
                                  onClick={() => void handleDownload(doc)}
                                >
                                  <IoDownloadOutline size={16} aria-hidden="true" />
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              className="docs-button docs-button-sm"
                              aria-label={`Anexar arquivo para ${doc.tipo_documento}`}
                              onClick={() => triggerUploadForDoc(doc.id)}
                            >
                              <IoCloudUploadOutline size={15} aria-hidden="true" />
                              Anexar
                            </button>

                            {doc.status !== 'Aprovado' && (
                              <button
                                type="button"
                                className="docs-button docs-button-sm docs-button-whatsapp"
                                aria-label={`Aprovar ${doc.tipo_documento}`}
                                onClick={() =>
                                  void onApproveDocument(selectedCase.id, doc.id)
                                }
                              >
                                <IoCheckmarkCircleOutline
                                  size={15}
                                  aria-hidden="true"
                                />
                                Aprovar
                              </button>
                            )}

                            {doc.status !== 'Reprovado/Ilegível' && (
                              <button
                                type="button"
                                className="docs-button docs-button-sm docs-button-danger"
                                aria-label={`Reprovar ${doc.tipo_documento}`}
                                onClick={() =>
                                  onOpenRejectModal(selectedCase.id, doc)
                                }
                              >
                                <IoCloseCircleOutline size={15} aria-hidden="true" />
                                Reprovar
                              </button>
                            )}
                          </div>
                        </div>

                        {isPreviewOpen && hasFile && (
                          <DocumentPreview documento={doc} />
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              {!selectedCase.arquivado && (
                <footer className="documents-session-footer">
                  <span className="documents-section-note">
                    Concluir arquiva esta triagem; documentos aprovados seguem disponíveis em
                    Por cliente.
                  </span>
                  <button
                    type="button"
                    className="docs-button"
                    onClick={() => onRequestCompleteTriage(selectedCase)}
                  >
                    <IoArchiveOutline size={16} aria-hidden="true" />
                    Concluir triagem
                  </button>
                </footer>
              )}
            </>
          )}
        </section>
      </div>
    </section>
  );
}

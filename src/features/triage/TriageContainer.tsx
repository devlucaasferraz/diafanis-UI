import * as React from 'react';
import {
  IoAddOutline,
  IoArchiveOutline,
  IoArrowBackOutline,
  IoBusinessOutline,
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
  IoFolderOutline,
  IoImageOutline,
  IoLinkOutline,
  IoLogoWhatsapp,
  IoNotificationsOutline,
  IoOptionsOutline,
  IoPersonOutline,
  IoRefreshOutline,
  IoSearchOutline,
} from 'react-icons/io5';
import { Bot, Scale } from 'lucide-react';
import { PageHeader } from '@/features/ui/page-header';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/features/ui/dropdown-menu';
import { useOptionalAuth } from '@/features/auth/AuthContext';
import {
  alternarBotTriagem,
  aprovarDocumento,
  concluirTriagem,
  criarDocumentoManual,
  criarProcesso,
  listarClientes,
  listarDocumentos,
  listarHistoricoTriagem,
  listarProcessos,
  listarTriagens,
  obterArquivoDocumento,
  reprovarDocumento,
  uploadDocumento,
  vincularProcessoTriagem,
} from './api';
import { CompleteTriageAlertModal } from './CompleteTriageAlertModal';
import { DocumentDropzone } from './DocumentDropzone';
import { DocumentPreviewDialog } from './DocumentPreview';
import { LinkProcessModal } from './LinkProcessModal';
import { RejectDocumentModal } from './RejectDocumentModal';
import { WhatsAppRedirectOverlay } from './WhatsAppRedirectOverlay';
import type {
  ClientDocumentsFilter,
  ClientWorkspaceEntry,
  Cliente,
  Documento,
  HistoricoTriagemEvent,
  Processo,
  TriageCase,
} from './types';
import {
  buildClientWorkspaceEntries,
  buildHandoffMessage,
  buildWhatsAppUrl,
  formatDocumentDate,
  formatHistoryEventType,
  formatPhoneBR,
  formatRelativeMessageTime,
  getInitials,
  summarizeCnj,
} from './utils';
import './documents.css';

export interface TriageContainerProps {
  initialClientId?: string;
  initialCaseId?: string;
}

const PAGE_SIZE = 10;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

function clientRowStatus(entry: ClientWorkspaceEntry): {
  label: string;
  tone: 'green' | 'amber' | 'neutral';
} {
  if (entry.needsHelp) {
    return { label: 'Solicitou ajuda', tone: 'amber' };
  }
  if (entry.assumedAttendance) {
    return { label: 'Atendimento assumido', tone: 'amber' };
  }
  if (entry.approvedCount > 0) {
    return {
      label:
        entry.approvedCount === 1
          ? '1 documento aprovado'
          : `${entry.approvedCount} documentos aprovados`,
      tone: 'green',
    };
  }
  if (entry.inCollection) {
    return { label: 'Coleta em andamento', tone: 'neutral' };
  }
  if (entry.documentos.length > 0) {
    return {
      label:
        entry.documentos.length === 1
          ? '1 documento em análise'
          : `${entry.documentos.length} documentos`,
      tone: 'neutral',
    };
  }
  return { label: 'Sem documentos', tone: 'neutral' };
}

export const TriageContainer: React.FC<TriageContainerProps> = ({
  initialClientId,
  initialCaseId,
}) => {
  const auth = useOptionalAuth();
  const lawyerName = auth?.user?.nome ?? '';
  const officeName = auth?.escritorio?.nome ?? '';

  const [cases, setCases] = React.useState<TriageCase[]>([]);
  const [clients, setClients] = React.useState<Cliente[]>([]);
  const [processes, setProcesses] = React.useState<Processo[]>([]);
  const [documents, setDocuments] = React.useState<Documento[]>([]);

  const [isLoading, setIsLoading] = React.useState(true);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = React.useState<string | null>(
    null
  );

  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState<ClientDocumentsFilter>('all');
  const [page, setPage] = React.useState(1);
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>(
    initialClientId ?? null
  );
  const [detailOpen, setDetailOpen] = React.useState(
    Boolean(initialClientId || initialCaseId)
  );
  const [dismissedAlertClientId, setDismissedAlertClientId] = React.useState<
    string | null
  >(null);

  const [docSearch, setDocSearch] = React.useState('');
  const [showDropzone, setShowDropzone] = React.useState(false);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);
  const [downloadError, setDownloadError] = React.useState('');
  const [assuming, setAssuming] = React.useState(false);

  // History for selected client's active triage
  const [history, setHistory] = React.useState<HistoricoTriagemEvent[]>([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [historyError, setHistoryError] = React.useState('');

  // Dialogs & overlays
  const [previewDoc, setPreviewDoc] = React.useState<Documento | null>(null);
  const [redirectTarget, setRedirectTarget] = React.useState<{
    clientName: string;
    clientPhone: string;
    message: string;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<{
    caseId: string;
    documento: Documento;
  } | null>(null);
  const [linkProcessTargetCase, setLinkProcessTargetCase] =
    React.useState<TriageCase | null>(null);
  const [completeAlertCase, setCompleteAlertCase] =
    React.useState<TriageCase | null>(null);

  // Hidden file input for replacing an existing document inside a triage
  const [replaceTargetDoc, setReplaceTargetDoc] = React.useState<{
    caseId: string;
    docId: string;
  } | null>(null);
  const replaceInputRef = React.useRef<HTMLInputElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const [fetchedCases, fetchedClients, fetchedProcesses, fetchedDocuments] =
        await Promise.all([
          listarTriagens(),
          listarClientes(),
          listarProcessos(),
          listarDocumentos(),
        ]);
      setCases(fetchedCases);
      setClients(fetchedClients);
      setProcesses(fetchedProcesses);
      setDocuments(fetchedDocuments);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar documentos e clientes da API.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Resolve initialClientId or initialCaseId once data loads
  React.useEffect(() => {
    if (initialClientId) {
      setSelectedClientId(initialClientId);
      setDetailOpen(true);
    } else if (initialCaseId && cases.length > 0) {
      const foundCase = cases.find((c) => c.id === initialCaseId);
      if (foundCase) {
        setSelectedClientId(foundCase.cliente.id);
        setDetailOpen(true);
      }
    }
  }, [initialClientId, initialCaseId, cases]);

  const entries = React.useMemo(
    () => buildClientWorkspaceEntries(clients, documents, cases),
    [clients, documents, cases]
  );

  const processById = React.useMemo(() => {
    const map = new Map<string, Processo>();
    for (const proc of processes) map.set(proc.id, proc);
    return map;
  }, [processes]);

  const filteredEntries = React.useMemo(() => {
    const term = normalizeText(search);
    return entries.filter((entry) => {
      if (filter === 'help' && !entry.needsHelp && !entry.assumedAttendance) {
        return false;
      }
      if (filter === 'approved' && entry.approvedCount === 0) return false;
      if (filter === 'collecting' && !entry.inCollection) return false;
      if (!term) return true;

      const clientMatch =
        normalizeText(entry.cliente.nome).includes(term) ||
        normalizeText(entry.cliente.cpf || '').includes(term) ||
        normalizeText(entry.cliente.cnpj || '').includes(term) ||
        (entry.cliente.telefone || '').includes(term) ||
        (entry.activeTriage &&
          (normalizeText(entry.activeTriage.area_motivo).includes(term) ||
            normalizeText(entry.activeTriage.protocolo).includes(term)));
      if (clientMatch) return true;

      return entry.documentos.some((doc) => {
        const proc = doc.processo_id
          ? processById.get(doc.processo_id)
          : undefined;
        return (
          normalizeText(doc.tipo_documento).includes(term) ||
          normalizeText(doc.nome).includes(term) ||
          Boolean(proc && normalizeText(proc.numero_cnj).includes(term))
        );
      });
    });
  }, [entries, filter, search, processById]);

  React.useEffect(() => {
    setPage(1);
  }, [search, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = React.useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredEntries.slice(start, start + PAGE_SIZE);
  }, [filteredEntries, safePage]);

  const helpEntriesOnPage = React.useMemo(
    () =>
      filter === 'all' && !search.trim()
        ? pageEntries.filter((entry) => entry.needsHelp)
        : [],
    [pageEntries, filter, search]
  );
  const helpIds = React.useMemo(
    () => new Set(helpEntriesOnPage.map((e) => e.cliente.id)),
    [helpEntriesOnPage]
  );
  const regularEntriesOnPage = React.useMemo(
    () => pageEntries.filter((e) => !helpIds.has(e.cliente.id)),
    [pageEntries, helpIds]
  );

  const selectedEntry = React.useMemo(
    () => entries.find((e) => e.cliente.id === selectedClientId) ?? null,
    [entries, selectedClientId]
  );

  const activeTriage = selectedEntry?.activeTriage ?? null;

  const nextHelpAlert = React.useMemo(
    () =>
      entries.find(
        (entry) =>
          entry.needsHelp &&
          entry.cliente.id !== selectedClientId &&
          entry.cliente.id !== dismissedAlertClientId
      ) ?? null,
    [entries, selectedClientId, dismissedAlertClientId]
  );

  const totalHelpCount = React.useMemo(
    () => entries.filter((e) => e.needsHelp).length,
    [entries]
  );
  const totalWithApprovedCount = React.useMemo(
    () => entries.filter((e) => e.approvedCount > 0).length,
    [entries]
  );
  const totalCollectingCount = React.useMemo(
    () => entries.filter((e) => e.inCollection).length,
    [entries]
  );

  React.useEffect(() => {
    if (!activeTriage) {
      setHistory([]);
      setHistoryLoading(false);
      setHistoryError('');
      return;
    }
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError('');
    listarHistoricoTriagem(activeTriage.id, controller.signal)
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
  }, [activeTriage?.id, activeTriage?.updated_at]);

  React.useEffect(() => {
    if (!selectedClientId || !window.matchMedia('(max-width: 760px)').matches)
      return;
    if (detailOpen) headingRef.current?.focus();
  }, [selectedClientId, detailOpen]);

  const showFeedback = (msg: string) => {
    setApiError(null);
    setFeedbackBanner(msg);
  };

  const showError = (err: unknown, fallback: string) => {
    setApiError(err instanceof Error ? err.message : fallback);
  };

  const replaceCaseInState = React.useCallback((updated: TriageCase) => {
    setCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const upsertDocumentInState = React.useCallback((doc: Documento) => {
    setDocuments((prev) => [doc, ...prev.filter((item) => item.id !== doc.id)]);
  }, []);

  function selectClient(clientId: string) {
    setSelectedClientId(clientId);
    setDetailOpen(true);
    setDocSearch('');
    setShowDropzone(false);
    setDownloadError('');
  }

  async function handleManualDocumentUpload(payload: {
    tipo_documento: string;
    arquivo: File;
    processo: string | null;
  }) {
    if (!selectedEntry) return;
    const created = await criarDocumentoManual({
      cliente: selectedEntry.cliente.id,
      tipo_documento: payload.tipo_documento,
      arquivo: payload.arquivo,
      processo: payload.processo,
      status: 'APROVADO',
    });
    upsertDocumentInState(created);
    setShowDropzone(false);
    showFeedback(
      `Documento "${created.tipo_documento}" salvo na pasta de ${selectedEntry.cliente.nome}.`
    );
  }

  async function handleApproveDocument(doc: Documento) {
    try {
      const result = await aprovarDocumento(doc.id);
      upsertDocumentInState(result.documento);
      if (result.triagem) replaceCaseInState(result.triagem);
      showFeedback(`"${result.documento.tipo_documento}" aprovado.`);
    } catch (err) {
      showError(err, 'Não foi possível aprovar o documento.');
    }
  }

  async function handleRejectDocument(
    documentId: string,
    customReason: string,
    notifyWhatsApp: boolean
  ) {
    try {
      const result = await reprovarDocumento(
        documentId,
        customReason,
        notifyWhatsApp
      );
      upsertDocumentInState(result.documento);
      if (result.triagem) replaceCaseInState(result.triagem);
      showFeedback('Documento reprovado. Motivo registrado no histórico.');
    } catch (err) {
      showError(err, 'Não foi possível reprovar o documento.');
    }
  }

  async function handleReplaceFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !replaceTargetDoc) return;
    try {
      const result = await uploadDocumento(replaceTargetDoc.docId, file);
      upsertDocumentInState(result.documento);
      if (result.triagem) replaceCaseInState(result.triagem);
      showFeedback(`Arquivo "${file.name}" anexado.`);
    } catch (err) {
      showError(err, 'Não foi possível anexar o arquivo.');
    } finally {
      setReplaceTargetDoc(null);
    }
  }

  async function handleAssumeAttendance(entry: ClientWorkspaceEntry) {
    const message = buildHandoffMessage(
      entry.cliente.nome,
      lawyerName,
      officeName
    );
    setAssuming(true);
    try {
      if (entry.activeTriage) {
        const updated = await alternarBotTriagem(
          entry.activeTriage.id,
          true,
          lawyerName
            ? `Atendimento assumido por ${lawyerName} via WhatsApp.`
            : 'Atendimento assumido pela equipe via WhatsApp.'
        );
        replaceCaseInState(updated);
      }
      setRedirectTarget({
        clientName: entry.cliente.nome,
        clientPhone: entry.cliente.telefone,
        message,
      });
    } catch (err) {
      showError(err, 'Não foi possível assumir o atendimento.');
    } finally {
      setAssuming(false);
    }
  }

  async function handleResumeBot(caseId: string) {
    try {
      const updated = await alternarBotTriagem(
        caseId,
        false,
        'Atendimento devolvido ao bot.'
      );
      replaceCaseInState(updated);
      showFeedback('Bot retomado para este cliente.');
    } catch (err) {
      showError(err, 'Não foi possível retomar o bot.');
    }
  }

  async function handleLinkProcess(
    triageCase: TriageCase,
    processo: Processo,
    isCustom?: boolean
  ) {
    let targetProcess = processo;
    if (isCustom || !processo.id) {
      targetProcess = await criarProcesso({
        numero_processo: processo.numero_cnj,
        cliente: triageCase.cliente.id,
        vara: processo.vara,
        status: 'Em Andamento',
      });
      setProcesses((prev) => [targetProcess, ...prev]);
    }
    const updatedCase = await vincularProcessoTriagem(
      triageCase.id,
      targetProcess.id
    );
    replaceCaseInState(updatedCase);
    const updatedDocIds = new Set(updatedCase.documentos.map((d) => d.id));
    setDocuments((prev) =>
      prev.map((doc) =>
        updatedDocIds.has(doc.id)
          ? { ...doc, processo_id: targetProcess.id }
          : doc
      )
    );
    showFeedback(`Vinculado ao processo ${targetProcess.numero_cnj}.`);
  }

  async function performCompleteTriage(caseId: string) {
    try {
      const updated = await concluirTriagem(caseId);
      replaceCaseInState(updated);
      showFeedback(
        'Coleta concluída. Os documentos aprovados permanecem salvos para este cliente.'
      );
    } catch (err) {
      showError(err, 'Não foi possível concluir a coleta.');
    }
  }

  function handleRequestCompleteTriage(triageCase: TriageCase) {
    const nonApproved = triageCase.documentos.filter(
      (d) => d.status !== 'Aprovado'
    );
    if (nonApproved.length > 0) {
      setCompleteAlertCase(triageCase);
      return;
    }
    void performCompleteTriage(triageCase.id);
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

  const selectedClientProcesses = React.useMemo(() => {
    if (!selectedEntry) return [];
    return processes.filter(
      (p) => !p.cliente_id || p.cliente_id === selectedEntry.cliente.id
    );
  }, [processes, selectedEntry]);

  const visibleClientDocs = React.useMemo(() => {
    if (!selectedEntry) return [];
    const term = normalizeText(docSearch);
    if (!term) return selectedEntry.documentos;
    return selectedEntry.documentos.filter((doc) => {
      const proc = doc.processo_id ? processById.get(doc.processo_id) : undefined;
      return (
        normalizeText(doc.tipo_documento).includes(term) ||
        normalizeText(doc.nome).includes(term) ||
        Boolean(proc && normalizeText(proc.numero_cnj).includes(term))
      );
    });
  }, [selectedEntry, docSearch, processById]);

  const selectedStatus = selectedEntry ? clientRowStatus(selectedEntry) : null;
  const showAttendanceSection = Boolean(
    selectedEntry &&
      (selectedEntry.needsHelp ||
        selectedEntry.assumedAttendance ||
        (activeTriage &&
          (activeTriage.conversa_bot.motivo_relatado ||
            activeTriage.conversa_bot.alerta_dificuldade ||
            activeTriage.conversa_bot.ultima_mensagem)))
  );
  const prioritizeAttendance = Boolean(
    selectedEntry && (selectedEntry.needsHelp || selectedEntry.assumedAttendance)
  );

  const clientNotFound = Boolean(
    initialClientId && !isLoading && !apiError && !selectedEntry
  );

  const progressRatio =
    entries.length > 0
      ? Math.round((totalWithApprovedCount / entries.length) * 100)
      : 0;
  const rangeStart =
    filteredEntries.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, filteredEntries.length);

  function renderClientRow(entry: ClientWorkspaceEntry) {
    const isSelected = selectedClientId === entry.cliente.id;
    const status = clientRowStatus(entry);
    const EntityIcon =
      entry.cliente.tipo_pessoa === 'PJ' ? IoBusinessOutline : IoPersonOutline;

    return (
      <button
        key={entry.cliente.id}
        type="button"
        className={`docs-row-btn${isSelected ? ' is-selected' : ''}`}
        aria-pressed={isSelected}
        onClick={() => selectClient(entry.cliente.id)}
      >
        <div className="docs-row-identity">
          <span className="docs-avatar" aria-hidden="true">
            {entry.needsHelp || entry.assumedAttendance ? (
              getInitials(entry.cliente.nome)
            ) : (
              <EntityIcon size={17} />
            )}
          </span>
          <div className="docs-row-text">
            <strong>{entry.cliente.nome}</strong>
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
            entry.needsHelp ? ' docs-row-trailing--amber' : ''
          }`}
          aria-hidden="true"
        >
          {entry.needsHelp ? (
            <IoNotificationsOutline size={16} />
          ) : (
            <IoChevronForwardOutline size={16} />
          )}
        </span>
      </button>
    );
  }

  const attendanceBlock = selectedEntry && showAttendanceSection && (
    <section className="docs-block" aria-label="Resumo do atendimento">
      <div className="docs-block-head">
        <h3>Resumo do atendimento</h3>
        <span className="docs-block-sub">
          {selectedEntry.assumedAttendance
            ? 'Atendimento assumido no WhatsApp'
            : selectedEntry.needsHelp
              ? 'Aguardando advogado'
              : 'Coleta pelo bot'}
        </span>
      </div>

      <ol className="docs-history">
        {activeTriage?.conversa_bot.motivo_relatado && (
          <li>
            <span className="docs-history-author">
              {selectedEntry.cliente.nome}
              {activeTriage.area_motivo ? ` · ${activeTriage.area_motivo}` : ''}
            </span>
            <p>{activeTriage.conversa_bot.motivo_relatado}</p>
          </li>
        )}

        {activeTriage?.conversa_bot.alerta_dificuldade && (
          <li className="is-alert">
            <span className="docs-history-author">
              {selectedEntry.cliente.nome} · solicitou ajuda
            </span>
            <p>{activeTriage.conversa_bot.alerta_dificuldade}</p>
          </li>
        )}

        {activeTriage?.conversa_bot.ultima_mensagem && (
          <li>
            <span className="docs-history-author">
              Bot Diafanís · {activeTriage.conversa_bot.horario_ultima_mensagem}
            </span>
            <p>{activeTriage.conversa_bot.ultima_mensagem}</p>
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
        <p className="docs-form-note" role="status" style={{ marginTop: 10 }}>
          Carregando histórico…
        </p>
      )}
      {historyError && (
        <p className="docs-form-error" role="alert" style={{ marginTop: 10 }}>
          {historyError}
        </p>
      )}

      <div className="docs-handoff-actions">
        {!selectedEntry.assumedAttendance ? (
          <button
            type="button"
            className={`docs-btn ${
              selectedEntry.needsHelp ? 'docs-btn-primary' : 'docs-btn-whatsapp'
            }`}
            disabled={assuming}
            onClick={() => void handleAssumeAttendance(selectedEntry)}
          >
            <IoLogoWhatsapp size={17} aria-hidden="true" />
            {assuming ? 'Assumindo atendimento…' : 'Assumir atendimento'}
          </button>
        ) : (
          <>
            {selectedEntry.cliente.telefone && (
              <a
                className="docs-btn docs-btn-whatsapp"
                href={buildWhatsAppUrl(
                  selectedEntry.cliente.telefone,
                  buildHandoffMessage(
                    selectedEntry.cliente.nome,
                    lawyerName,
                    officeName
                  )
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IoLogoWhatsapp size={17} aria-hidden="true" />
                Abrir no WhatsApp
              </a>
            )}
            {activeTriage && (
              <button
                type="button"
                className="docs-btn docs-btn-ghost"
                onClick={() => void handleResumeBot(activeTriage.id)}
              >
                <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
                Retomar bot
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );

  const documentsBlock = selectedEntry && (
    <section className="docs-block" aria-label="Documentos do cliente">
      <div className="docs-block-head">
        <h3>Documentos</h3>
        <span className="docs-block-sub">
          {selectedEntry.approvedCount === 1
            ? '1 aprovado'
            : `${selectedEntry.approvedCount} aprovados`}
        </span>
      </div>

      {downloadError && (
        <p role="alert" className="docs-inline-error">
          {downloadError}
        </p>
      )}

      {(showDropzone || selectedEntry.documentos.length === 0) && (
        <DocumentDropzone
          clientName={selectedEntry.cliente.nome}
          processes={selectedClientProcesses}
          onUpload={handleManualDocumentUpload}
          onCancel={
            selectedEntry.documentos.length > 0
              ? () => setShowDropzone(false)
              : undefined
          }
        />
      )}

      {selectedEntry.documentos.length > 3 && (
        <label className="docs-vault-subsearch">
          <IoSearchOutline size={15} aria-hidden="true" />
          <input
            type="text"
            aria-label="Filtrar documentos deste cliente"
            placeholder="Filtrar por tipo, arquivo ou CNJ"
            value={docSearch}
            onChange={(e) => setDocSearch(e.target.value)}
          />
        </label>
      )}

      {selectedEntry.documentos.length > 0 && visibleClientDocs.length === 0 ? (
        <p className="docs-state-text">
          Nenhum documento corresponde ao filtro informado.
        </p>
      ) : (
        visibleClientDocs.map((doc) => {
          const hasFile = Boolean(doc.url_arquivo);
          const linkedProcess = doc.processo_id
            ? processById.get(doc.processo_id)
            : undefined;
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
                  <span>
                    {formatDocumentDate(doc.updated_at || doc.created_at)}
                  </span>
                  {linkedProcess && (
                    <span className="inline-flex items-center gap-1">
                      <Scale size={12} strokeWidth={1.5} aria-hidden="true" />
                      {summarizeCnj(linkedProcess.numero_cnj)}
                    </span>
                  )}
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
                      onClick={() => setPreviewDoc(doc)}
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
                    onClick={() => void handleApproveDocument(doc)}
                  >
                    Aprovar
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
                        onSelect={() => void handleApproveDocument(doc)}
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
                      onSelect={() => {
                        setReplaceTargetDoc({
                          caseId: doc.triagem_id || activeTriage?.id || '',
                          docId: doc.id,
                        });
                        replaceInputRef.current?.click();
                      }}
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
                        onSelect={() =>
                          setRejectTarget({
                            caseId: doc.triagem_id || activeTriage?.id || '',
                            documento: doc,
                          })
                        }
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
        })
      )}
    </section>
  );

  const rejectTargetCase = rejectTarget
    ? cases.find((c) => c.id === rejectTarget.caseId)
    : null;

  return (
    <main className="feature-page docs-page">
      <PageHeader
        title="Documentos"
        icon={IoFolderOutline}
        actions={
          <>
            <span
              className={`docs-bot-indicator${
                totalHelpCount > 0 ? ' docs-bot-indicator--attention' : ''
              }`}
            >
              <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
              {totalHelpCount > 0
                ? `${totalHelpCount} ${
                    totalHelpCount === 1
                      ? 'solicitou ajuda'
                      : 'solicitaram ajuda'
                  }`
                : 'Integrado ao bot'}
            </span>
            <button
              type="button"
              className="docs-icon-btn"
              aria-label="Atualizar documentos"
              title="Atualizar"
              disabled={isLoading}
              onClick={() => void loadData()}
            >
              <IoRefreshOutline size={18} aria-hidden="true" />
            </button>
          </>
        }
      />

      {apiError && (
        <div role="alert" className="docs-inline-error">
          <span>{apiError}</span>
          <button
            type="button"
            className="docs-inline-link"
            disabled={isLoading}
            onClick={() => void loadData()}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {clientNotFound && (
        <p role="alert" className="docs-inline-error">
          Cliente não encontrado. Selecione outro cliente na lista.
        </p>
      )}

      {feedbackBanner && (
        <div role="status" className="docs-inline-notice">
          <span>{feedbackBanner}</span>
          <button
            type="button"
            className="docs-icon-btn"
            aria-label="Fechar aviso"
            onClick={() => setFeedbackBanner(null)}
          >
            <IoCloseOutline size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {nextHelpAlert && (
        <div className="docs-help-toast" role="status">
          <button
            type="button"
            className="docs-help-toast-main"
            onClick={() => selectClient(nextHelpAlert.cliente.id)}
          >
            <IoNotificationsOutline size={20} aria-hidden="true" />
            <div>
              <strong>{nextHelpAlert.cliente.nome} precisa de ajuda</strong>
              <span>
                {nextHelpAlert.activeTriage?.conversa_bot.alerta_dificuldade ||
                  'O cliente solicitou atendimento à equipe.'}
              </span>
            </div>
          </button>
          <button
            type="button"
            className="docs-icon-btn"
            aria-label="Dispensar notificação"
            onClick={() => setDismissedAlertClientId(nextHelpAlert.cliente.id)}
          >
            <IoCloseOutline size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        className="docs-workspace"
        data-detail-open={detailOpen && Boolean(selectedEntry)}
      >
        <aside className="docs-sidebar" aria-label="Clientes e documentos">
          <div className="docs-sidebar-tools">
            <label className="docs-search">
              <IoSearchOutline size={17} aria-hidden="true" />
              <input
                type="text"
                aria-label="Buscar cliente ou documento"
                placeholder="Buscar cliente ou documento"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="docs-filter-trigger"
                  aria-label="Filtrar clientes"
                  title="Filtros"
                >
                  <IoOptionsOutline size={18} aria-hidden="true" />
                  {filter !== 'all' && (
                    <span className="docs-filter-dot" aria-hidden="true" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="prisma-theme docs-filter-popover"
                align="end"
                aria-label="Filtros de documentos"
              >
                <div className="docs-filter-group" role="group" aria-label="Situação">
                  {(
                    [
                      ['all', 'Todos os clientes', entries.length],
                      ['help', 'Solicitou ajuda', totalHelpCount],
                      ['approved', 'Com documentos aprovados', totalWithApprovedCount],
                      ['collecting', 'Coleta em andamento', totalCollectingCount],
                    ] as const
                  ).map(([id, label, count]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={filter === id}
                      onClick={() => setFilter(id)}
                    >
                      {label}
                      <span>{count}</span>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div className="docs-list">
            {isLoading ? (
              <p className="docs-state-text" role="status">
                Carregando clientes e documentos…
              </p>
            ) : pageEntries.length === 0 ? (
              <p className="docs-state-text">
                {entries.length === 0
                  ? 'Nenhum cliente cadastrado.'
                  : 'Nenhum cliente ou documento encontrado.'}
              </p>
            ) : (
              <>
                {helpEntriesOnPage.length > 0 && (
                  <section aria-label="Solicitaram ajuda">
                    <h2 className="docs-group-title docs-group-title--attention">
                      Solicitaram ajuda
                    </h2>
                    {helpEntriesOnPage.map(renderClientRow)}
                  </section>
                )}

                {regularEntriesOnPage.length > 0 && (
                  <section aria-label="Clientes">
                    {helpEntriesOnPage.length > 0 && (
                      <h2 className="docs-group-title">Clientes</h2>
                    )}
                    {regularEntriesOnPage.map(renderClientRow)}
                  </section>
                )}
              </>
            )}
          </div>

          {!isLoading && entries.length > 0 && (
            <div className="docs-collection-summary">
              <div className="docs-collection-summary-head">
                <span>Documentos por cliente</span>
                <span>{entries.length}</span>
              </div>
              <div className="docs-progress-track" aria-hidden="true">
                <div
                  className="docs-progress-fill"
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
              <div className="docs-collection-summary-counts">
                <strong>
                  {totalWithApprovedCount}{' '}
                  {totalWithApprovedCount === 1
                    ? 'com aprovados'
                    : 'com aprovados'}
                </strong>
                <span>{totalCollectingCount} em andamento</span>
                {totalHelpCount > 0 && <span>{totalHelpCount} ajuda</span>}
              </div>
            </div>
          )}

          {filteredEntries.length > PAGE_SIZE && (
            <footer className="docs-pagination">
              <span>
                {rangeStart}–{rangeEnd} de {filteredEntries.length}
              </span>
              <div>
                <button
                  type="button"
                  className="docs-icon-btn"
                  aria-label="Anterior"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <IoChevronBackOutline size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="docs-icon-btn"
                  aria-label="Próximo"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <IoChevronForwardOutline size={15} aria-hidden="true" />
                </button>
              </div>
            </footer>
          )}
        </aside>

        <section className="docs-detail" aria-label="Pasta do cliente">
          {!selectedEntry ? (
            <div className="docs-empty">
              <IoFolderOpenOutline size={36} aria-hidden="true" />
              <h2>Cada cliente, seus documentos.</h2>
              <p>
                Selecione um cliente ao lado para consultar os arquivos, anexar
                documentos ou assumir um atendimento.
              </p>
            </div>
          ) : (
            <>
              <input
                ref={replaceInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                data-testid="replace-file-input"
                className="sr-only"
                onChange={(e) => void handleReplaceFileChange(e)}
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
                    {getInitials(selectedEntry.cliente.nome)}
                  </span>
                  <div>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {selectedEntry.cliente.nome}
                    </h2>
                    <div className="docs-detail-meta">
                      <span>
                        {selectedEntry.cliente.tipo_pessoa === 'PJ' &&
                        selectedEntry.cliente.cnpj
                          ? `CNPJ ${selectedEntry.cliente.cnpj}`
                          : `CPF ${selectedEntry.cliente.cpf}`}
                      </span>
                      {selectedEntry.cliente.telefone && (
                        <span>
                          {formatPhoneBR(selectedEntry.cliente.telefone)}
                        </span>
                      )}
                      {activeTriage?.processo && (
                        <span className="inline-flex items-center gap-1">
                          <Scale
                            size={12}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          {summarizeCnj(activeTriage.processo.numero_cnj)}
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

                  {selectedEntry.documentos.length > 0 && (
                    <button
                      type="button"
                      className="docs-btn docs-btn-sm"
                      aria-expanded={showDropzone}
                      onClick={() => setShowDropzone((open) => !open)}
                    >
                      <IoAddOutline size={15} aria-hidden="true" />
                      Adicionar documento
                    </button>
                  )}

                  {activeTriage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="docs-icon-btn"
                          aria-label="Mais ações do atendimento"
                        >
                          <IoEllipsisHorizontal size={19} aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="prisma-theme" align="end">
                        {!activeTriage.processo && (
                          <DropdownMenuItem
                            onSelect={() =>
                              setLinkProcessTargetCase(activeTriage)
                            }
                          >
                            <IoLinkOutline
                              className="mr-2"
                              size={16}
                              aria-hidden="true"
                            />
                            Vincular processo
                          </DropdownMenuItem>
                        )}
                        {!activeTriage.arquivado && (
                          <DropdownMenuItem
                            onSelect={() =>
                              handleRequestCompleteTriage(activeTriage)
                            }
                          >
                            <IoArchiveOutline
                              className="mr-2"
                              size={16}
                              aria-hidden="true"
                            />
                            Concluir atendimento
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </header>

              {prioritizeAttendance ? (
                <>
                  {attendanceBlock}
                  {documentsBlock}
                </>
              ) : (
                <>
                  {documentsBlock}
                  {attendanceBlock}
                </>
              )}
            </>
          )}
        </section>
      </div>

      <WhatsAppRedirectOverlay
        open={Boolean(redirectTarget)}
        clientName={redirectTarget?.clientName ?? ''}
        clientPhone={redirectTarget?.clientPhone ?? ''}
        lawyerName={lawyerName}
        officeName={officeName}
        message={redirectTarget?.message ?? ''}
        onClose={() => setRedirectTarget(null)}
      />

      <DocumentPreviewDialog
        documento={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {linkProcessTargetCase && (
        <LinkProcessModal
          isOpen={Boolean(linkProcessTargetCase)}
          clientName={linkProcessTargetCase.cliente.nome}
          processes={processes}
          onClose={() => setLinkProcessTargetCase(null)}
          onLinkProcess={async (proc, isCustom) => {
            await handleLinkProcess(linkProcessTargetCase, proc, isCustom);
            setLinkProcessTargetCase(null);
          }}
        />
      )}

      <RejectDocumentModal
        isOpen={Boolean(rejectTarget)}
        documento={rejectTarget?.documento ?? null}
        clientName={
          rejectTargetCase?.cliente.nome ??
          selectedEntry?.cliente.nome ??
          'Cliente'
        }
        onClose={() => setRejectTarget(null)}
        onConfirmReject={(docId, reason, notify) => {
          void handleRejectDocument(docId, reason, notify);
        }}
      />

      {completeAlertCase && (
        <CompleteTriageAlertModal
          isOpen={Boolean(completeAlertCase)}
          clientName={completeAlertCase.cliente.nome}
          nonApprovedDocuments={completeAlertCase.documentos.filter(
            (d) => d.status !== 'Aprovado'
          )}
          onClose={() => setCompleteAlertCase(null)}
          onForceComplete={() => {
            const targetId = completeAlertCase.id;
            setCompleteAlertCase(null);
            void performCompleteTriage(targetId);
          }}
        />
      )}
    </main>
  );
};

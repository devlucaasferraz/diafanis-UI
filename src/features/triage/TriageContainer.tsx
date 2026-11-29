import * as React from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import {
  Cliente,
  ProcessFilterType,
  Processo,
  TriageCase,
  TriageFilterTab,
} from './types';
import { buildWhatsAppUrl, computeMetrics } from './utils';
import {
  alternarBotTriagem,
  aprovarDocumento,
  concluirTriagem,
  criarCliente,
  criarProcesso,
  criarTriagem,
  listarClientes,
  listarProcessos,
  listarTriagens,
  reprovarDocumento,
  uploadDocumento,
  vincularProcessoTriagem,
} from './api';
import { TriageHeaderMetrics } from './TriageHeaderMetrics';
import { TriageFilters } from './TriageFilters';
import { TriageTable } from './TriageTable';
import { TriageDrawer } from './TriageDrawer';
import { TriagePagination } from './TriagePagination';
import { LinkProcessModal } from './LinkProcessModal';
import { NewTriageModal, NewTriageSessionPayload } from './NewTriageModal';
import { GlassPanel } from '@/features/ui/glass-panel';
import { Button } from '@/features/ui/button';

export const TriageContainer: React.FC = () => {
  const [cases, setCases] = React.useState<TriageCase[]>([]);
  const [clients, setClients] = React.useState<Cliente[]>([]);
  const [processes, setProcesses] = React.useState<Processo[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [apiError, setApiError] = React.useState<string | null>(null);

  const [currentTab, setCurrentTab] = React.useState<TriageFilterTab>('all');
  const [processFilter, setProcessFilter] =
    React.useState<ProcessFilterType>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [showArchived, setShowArchived] = React.useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 5;

  // Drawer state
  const [selectedCaseId, setSelectedCaseId] = React.useState<string | null>(
    null
  );
  const [drawerInitialDocId, setDrawerInitialDocId] = React.useState<
    string | null
  >(null);

  // Quick link process modal from table
  const [linkProcessTargetCase, setLinkProcessTargetCase] =
    React.useState<TriageCase | null>(null);

  // New Triage Modal state
  const [isNewModalOpen, setIsNewModalOpen] = React.useState(false);

  // Feedback banner
  const [feedbackBanner, setFeedbackBanner] = React.useState<string | null>(
    null
  );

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

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const [fetchedCases, fetchedClients, fetchedProcesses] =
        await Promise.all([
          listarTriagens(),
          listarClientes().catch(() => [] as Cliente[]),
          listarProcessos().catch(() => [] as Processo[]),
        ]);
      setCases(fetchedCases);
      setClients(fetchedClients);
      setProcesses(fetchedProcesses);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar as sessões de triagem da API.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = React.useMemo(() => computeMetrics(cases), [cases]);

  const filteredCases = React.useMemo(() => {
    return cases.filter((item) => {
      if (!showArchived && item.arquivado) return false;

      if (
        currentTab === 'collection' &&
        item.status_triagem !== 'Coleta em Andamento'
      ) {
        return false;
      }
      if (
        currentTab === 'ready' &&
        item.status_triagem !== 'Pronto para Análise'
      ) {
        return false;
      }
      if (
        currentTab === 'manual' &&
        item.status_triagem !== 'Intervenção Manual'
      ) {
        return false;
      }

      if (processFilter === 'leads' && item.processo !== null) {
        return false;
      }
      if (processFilter === 'ongoing' && item.processo === null) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.cliente.nome.toLowerCase().includes(q);
        const matchCpf = item.cliente.cpf.toLowerCase().includes(q);
        const matchPhone = item.cliente.telefone.toLowerCase().includes(q);
        const matchProtocol = item.protocolo.toLowerCase().includes(q);
        const matchArea = item.area_motivo.toLowerCase().includes(q);
        const matchProcess = item.processo
          ? item.processo.numero_cnj.toLowerCase().includes(q) ||
            item.processo.vara.toLowerCase().includes(q)
          : false;

        if (
          !matchName &&
          !matchCpf &&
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
  }, [cases, currentTab, processFilter, searchQuery, showArchived]);

  const handleTabChange = (tab: TriageFilterTab) => {
    setCurrentTab(tab);
    setCurrentPage(1);
  };

  const handleProcessFilterChange = (filter: ProcessFilterType) => {
    setProcessFilter(filter);
    setCurrentPage(1);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handleToggleShowArchived = () => {
    setShowArchived((prev) => !prev);
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / pageSize));
  const paginatedCases = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCases.slice(start, start + pageSize);
  }, [filteredCases, currentPage, pageSize]);

  const selectedCase = React.useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const handleSelectCase = (
    triageCase: TriageCase,
    initialDocumentId?: string
  ) => {
    setSelectedCaseId(triageCase.id);
    setDrawerInitialDocId(initialDocumentId || null);
  };

  const handleApproveDocument = async (caseId: string, documentId: string) => {
    try {
      const { documento, triagem } = await aprovarDocumento(documentId);
      if (triagem) {
        replaceCaseInState(triagem);
      } else {
        setCases((prev) =>
          prev.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === documentId ? documento : d
                  ),
                }
              : c
          )
        );
      }
      showFeedback('Documento aprovado e validado no checklist.');
    } catch (err) {
      showError(err, 'Não foi possível aprovar o documento.');
    }
  };

  const handleRejectDocument = async (
    caseId: string,
    documentId: string,
    customReason: string,
    notifyViaWhatsApp: boolean
  ) => {
    try {
      const { documento, triagem } = await reprovarDocumento(
        documentId,
        customReason,
        notifyViaWhatsApp
      );
      if (triagem) {
        replaceCaseInState(triagem);
      } else {
        setCases((prev) =>
          prev.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === documentId ? documento : d
                  ),
                }
              : c
          )
        );
      }
      showFeedback(
        notifyViaWhatsApp
          ? 'Documento recusado e solicitação personalizada registrada no histórico de WhatsApp.'
          : 'Documento marcado como Reprovado/Ilegível.'
      );
    } catch (err) {
      showError(err, 'Não foi possível recusar o documento.');
    }
  };

  const handleManualUpload = async (
    caseId: string,
    targetDocumentId: string,
    file: File
  ) => {
    try {
      const { documento, triagem } = await uploadDocumento(
        targetDocumentId,
        file
      );
      if (triagem) {
        replaceCaseInState(triagem);
      } else {
        setCases((prev) =>
          prev.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === targetDocumentId ? documento : d
                  ),
                }
              : c
          )
        );
      }
      showFeedback(`Arquivo "${documento.nome}" anexado manualmente e validado.`);
    } catch (err) {
      showError(err, 'Não foi possível enviar o arquivo.');
    }
  };

  const handleLinkProcess = async (
    caseId: string,
    processo: Processo,
    isCustom = false
  ) => {
    const targetCase = cases.find((c) => c.id === caseId);
    let processoFinal = processo;

    if (isCustom) {
      if (!targetCase) return;
      processoFinal = await criarProcesso({
        numero_processo: processo.numero_cnj,
        cliente: targetCase.cliente.id,
        vara: processo.vara,
        status: 'EM_ANDAMENTO',
      });
      setProcesses((prev) => [processoFinal, ...prev]);
    }

    const updated = await vincularProcessoTriagem(caseId, processoFinal.id);
    replaceCaseInState(updated);
    showFeedback(
      `Atendimento vinculado com sucesso ao processo ${processoFinal.numero_cnj}.`
    );
  };

  const handleTakeoverWhatsApp = async (triageCase: TriageCase) => {
    try {
      const updated = await alternarBotTriagem(
        triageCase.id,
        true,
        `Atendimento assumido no WhatsApp para ${triageCase.cliente.nome}.`
      );
      replaceCaseInState(updated);

      const url = buildWhatsAppUrl(
        triageCase.cliente.telefone,
        `Olá ${triageCase.cliente.nome.split(' ')[0]}, sou da equipe jurídica. Assumi seu atendimento por aqui para te ajudar com os documentos de ${triageCase.area_motivo}.`
      );
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        window.open(url, '_blank', 'noopener,noreferrer');
      }

      showFeedback(
        `Bot pausado para ${triageCase.cliente.nome}. Atendimento humano ativado no WhatsApp.`
      );
    } catch (err) {
      showError(err, 'Não foi possível pausar o bot para este atendimento.');
    }
  };

  const handleToggleBotPause = async (caseId: string, openWhatsApp = false) => {
    const target = cases.find((c) => c.id === caseId);
    if (!target) return;

    const willPause = !target.conversa_bot.bot_pausado;

    try {
      const updated = await alternarBotTriagem(caseId, willPause);
      replaceCaseInState(updated);

      if (willPause && openWhatsApp) {
        const url = buildWhatsAppUrl(
          target.cliente.telefone,
          `Olá ${target.cliente.nome.split(' ')[0]}, assumi seu atendimento para auxiliar no envio dos documentos.`
        );
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      }

      showFeedback(
        willPause
          ? `Bot pausado. Você assumiu o atendimento de ${target.cliente.nome}.`
          : `Bot reativado para o atendimento de ${target.cliente.nome}.`
      );
    } catch (err) {
      showError(err, 'Não foi possível alterar o estado do bot.');
    }
  };

  const handleCompleteTriage = async (caseId: string) => {
    const target = cases.find((c) => c.id === caseId);
    try {
      const updated = await concluirTriagem(caseId);
      replaceCaseInState(updated);
      setSelectedCaseId(null);
      if (target) {
        showFeedback(
          `Triagem de ${target.cliente.nome} (${target.protocolo}) concluída e arquivada com sucesso.`
        );
      }
    } catch (err) {
      showError(err, 'Não foi possível concluir a triagem.');
    }
  };

  const handleCreateNewSession = async (payload: NewTriageSessionPayload) => {
    let clientId = payload.cliente.id;

    if (payload.isNewClient) {
      const createdClient = await criarCliente({
        nome: payload.cliente.nome,
        telefone_whatsapp: payload.cliente.telefone,
        cpf: payload.cliente.cpf || null,
      });
      clientId = createdClient.id;
      setClients((prev) => [createdClient, ...prev]);
    }

    const newCase = await criarTriagem({
      cliente: clientId,
      processo: payload.processo ? payload.processo.id : null,
      area_motivo: payload.area_motivo,
      documentos_solicitados: payload.documentosSolicitados,
      disparar_whatsapp: payload.dispararWhatsAppImediatamente,
    });

    setCases((prev) => [newCase, ...prev]);
    setCurrentTab('all');
    setProcessFilter('all');
    setCurrentPage(1);
    showFeedback(
      payload.dispararWhatsAppImediatamente
        ? `Nova sessão ${newCase.protocolo} criada e disparo registrado para ${newCase.cliente.nome}.`
        : `Nova sessão ${newCase.protocolo} criada para ${newCase.cliente.nome}.`
    );
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto flex flex-col gap-5">
      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="rounded-lg p-1 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
            aria-label="Fechar aviso"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* API Error Banner */}
      {apiError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/35 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive animate-in fade-in"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{apiError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadData}
              className="h-7 gap-1.5 text-[11px]"
            >
              <RefreshCw className="size-3" />
              <span>Tentar novamente</span>
            </Button>
            <button
              type="button"
              onClick={() => setApiError(null)}
              className="rounded-lg p-1 hover:bg-destructive/15"
              aria-label="Fechar erro"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Cabeçalho e 3 Cards de Indicadores de Topo */}
      <TriageHeaderMetrics
        metrics={metrics}
        currentTab={currentTab}
        onTabChange={handleTabChange}
      />

      {/* 2. Caixa Única: Barra de Filtros + Tabela Principal + Paginação Integradas */}
      {isLoading ? (
        <GlassPanel className="p-10 flex flex-col items-center justify-center gap-3 text-center">
          <RefreshCw className="size-5 animate-spin text-primary" />
          <p className="text-xs font-medium text-muted-foreground">
            Carregando sessões da Central de Documentos...
          </p>
        </GlassPanel>
      ) : (
        <TriageTable
          cases={paginatedCases}
          selectedCaseId={selectedCaseId}
          onSelectCase={handleSelectCase}
          onTakeoverWhatsApp={handleTakeoverWhatsApp}
          onOpenLinkProcess={(c) => setLinkProcessTargetCase(c)}
          onCompleteTriage={handleCompleteTriage}
          header={
            <TriageFilters
              metrics={metrics}
              currentTab={currentTab}
              onTabChange={handleTabChange}
              processFilter={processFilter}
              onProcessFilterChange={handleProcessFilterChange}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              showArchived={showArchived}
              onToggleShowArchived={handleToggleShowArchived}
              onOpenNewTriageModal={() => setIsNewModalOpen(true)}
            />
          }
          footer={
            <TriagePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredCases.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          }
        />
      )}

      {/* 3. Drawer Lateral de Detalhes & Conferência (Split-View) */}
      <TriageDrawer
        triageCase={selectedCase}
        processes={processes}
        isOpen={Boolean(selectedCase)}
        initialDocumentId={drawerInitialDocId}
        onClose={() => setSelectedCaseId(null)}
        onApproveDocument={handleApproveDocument}
        onRejectDocument={handleRejectDocument}
        onManualUpload={handleManualUpload}
        onLinkProcess={handleLinkProcess}
        onToggleBotPause={handleToggleBotPause}
        onCompleteTriage={handleCompleteTriage}
      />

      {/* Modal de Vínculo a Processo Existente acionado pelo Menu da Tabela */}
      {linkProcessTargetCase && (
        <LinkProcessModal
          isOpen={Boolean(linkProcessTargetCase)}
          clientName={linkProcessTargetCase.cliente.nome}
          processes={processes}
          onClose={() => setLinkProcessTargetCase(null)}
          onLinkProcess={async (proc, isCustom) => {
            await handleLinkProcess(linkProcessTargetCase.id, proc, isCustom);
            setLinkProcessTargetCase(null);
          }}
        />
      )}

      {/* 4. Modal / Dialog de Nova Coleta */}
      <NewTriageModal
        isOpen={isNewModalOpen}
        clients={clients}
        processes={processes}
        onClose={() => setIsNewModalOpen(false)}
        onCreateSession={handleCreateNewSession}
      />
    </div>
  );
};

import * as React from 'react';
import {
  IoAddOutline,
  IoCloseOutline,
  IoFolderOutline,
  IoRefreshOutline,
} from 'react-icons/io5';
import { PageHeader } from '@/features/ui/page-header';
import {
  alternarBotTriagem,
  aprovarDocumento,
  concluirTriagem,
  criarCliente,
  criarProcesso,
  criarTriagem,
  listarClientes,
  listarDocumentos,
  listarProcessos,
  listarTriagens,
  reprovarDocumento,
  uploadDocumento,
  vincularProcessoTriagem,
} from './api';
import { ClientDocumentsVault } from './ClientDocumentsVault';
import { CompleteTriageAlertModal } from './CompleteTriageAlertModal';
import { LinkProcessModal } from './LinkProcessModal';
import { NewTriageModal, type NewTriageSessionPayload } from './NewTriageModal';
import { RejectDocumentModal } from './RejectDocumentModal';
import { TriageWorkspace } from './TriageWorkspace';
import type {
  Cliente,
  Documento,
  Processo,
  TriageCase,
  TriageViewTab,
} from './types';
import { buildWhatsAppUrl, computeMetrics } from './utils';
import './documents.css';

export interface TriageContainerProps {
  initialTab?: TriageViewTab;
  initialClientId?: string;
}

export const TriageContainer: React.FC<TriageContainerProps> = ({
  initialTab = 'triage',
  initialClientId,
}) => {
  const [activeTab, setActiveTab] = React.useState<TriageViewTab>(
    initialClientId ? 'clients' : initialTab
  );
  const [vaultClientId, setVaultClientId] = React.useState<string | undefined>(
    initialClientId
  );

  const [cases, setCases] = React.useState<TriageCase[]>([]);
  const [clients, setClients] = React.useState<Cliente[]>([]);
  const [processes, setProcesses] = React.useState<Processo[]>([]);
  const [approvedDocuments, setApprovedDocuments] = React.useState<Documento[]>([]);

  const [isLoading, setIsLoading] = React.useState(true);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = React.useState<string | null>(null);

  // Modals state
  const [isNewModalOpen, setIsNewModalOpen] = React.useState(false);
  const [newModalClientId, setNewModalClientId] = React.useState<string | undefined>(
    undefined
  );
  const [linkProcessTargetCase, setLinkProcessTargetCase] =
    React.useState<TriageCase | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<{
    caseId: string;
    documento: Documento;
  } | null>(null);
  const [completeAlertCase, setCompleteAlertCase] =
    React.useState<TriageCase | null>(null);

  React.useEffect(() => {
    if (initialClientId) {
      setActiveTab('clients');
      setVaultClientId(initialClientId);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, initialClientId]);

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

  const syncApprovedDocument = React.useCallback((doc: Documento) => {
    setApprovedDocuments((prev) => {
      const without = prev.filter((item) => item.id !== doc.id);
      if (doc.status === 'Aprovado') {
        return [doc, ...without];
      }
      return without;
    });
  }, []);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const [fetchedCases, fetchedClients, fetchedProcesses, fetchedApproved] =
        await Promise.all([
          listarTriagens(),
          listarClientes(),
          listarProcessos(),
          listarDocumentos({ status: 'APROVADO' }),
        ]);
      setCases(fetchedCases);
      setClients(fetchedClients);
      setProcesses(fetchedProcesses);
      setApprovedDocuments(fetchedApproved);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os documentos e triagens da API.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const metrics = React.useMemo(() => computeMetrics(cases), [cases]);

  const handleApproveDocument = async (caseId: string, documentId: string) => {
    try {
      const result = await aprovarDocumento(documentId);
      syncApprovedDocument(result.documento);
      if (result.triagem) {
        replaceCaseInState(result.triagem);
      } else {
        setCases((prev) =>
          prev.map((c) =>
            c.id !== caseId
              ? c
              : {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === documentId ? result.documento : d
                  ),
                }
          )
        );
      }
      showFeedback(
        'Documento aprovado e disponibilizado no acervo permanente do cliente.'
      );
    } catch (err) {
      showError(err, 'Não foi possível aprovar o documento na API.');
    }
  };

  const handleRejectDocument = async (
    documentId: string,
    customReason: string,
    notifyWhatsApp: boolean
  ) => {
    const caseId = rejectTarget?.caseId;
    try {
      const result = await reprovarDocumento(
        documentId,
        customReason,
        notifyWhatsApp
      );
      syncApprovedDocument(result.documento);
      if (result.triagem) {
        replaceCaseInState(result.triagem);
      } else if (caseId) {
        setCases((prev) =>
          prev.map((c) =>
            c.id !== caseId
              ? c
              : {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === documentId ? result.documento : d
                  ),
                }
          )
        );
      }
      showFeedback(
        notifyWhatsApp
          ? 'Documento reprovado e solicitação de reenvio registrada.'
          : 'Documento reprovado. Motivo registrado na triagem.'
      );
    } catch (err) {
      showError(err, 'Não foi possível reprovar o documento na API.');
    }
  };

  const handleManualUpload = async (
    caseId: string,
    documentId: string,
    file: File
  ) => {
    try {
      const result = await uploadDocumento(documentId, file);
      syncApprovedDocument(result.documento);
      if (result.triagem) {
        replaceCaseInState(result.triagem);
      } else {
        setCases((prev) =>
          prev.map((c) =>
            c.id !== caseId
              ? c
              : {
                  ...c,
                  documentos: c.documentos.map((d) =>
                    d.id === documentId ? result.documento : d
                  ),
                }
          )
        );
      }
      showFeedback(`Arquivo "${file.name}" anexado manualmente na triagem.`);
    } catch (err) {
      showError(err, 'Não foi possível fazer o upload do arquivo.');
    }
  };

  const handleLinkProcess = async (
    triageCase: TriageCase,
    processo: Processo,
    isCustom?: boolean
  ) => {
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
    setApprovedDocuments((prev) =>
      prev.map((doc) =>
        updatedDocIds.has(doc.id)
          ? { ...doc, processo_id: targetProcess.id }
          : doc
      )
    );
    showFeedback(
      `Triagem vinculada ao processo ${targetProcess.numero_cnj}.`
    );
  };

  const handleToggleBotPause = async (
    caseId: string,
    paused: boolean,
    openWhatsApp = false
  ) => {
    const target = cases.find((c) => c.id === caseId);
    try {
      const updated = await alternarBotTriagem(
        caseId,
        paused,
        paused
          ? 'Atendimento assumido pela equipe via WhatsApp.'
          : 'Bot retomado pela equipe.'
      );
      replaceCaseInState(updated);

      if (paused && openWhatsApp && target?.cliente.telefone) {
        const msg = `Olá ${target.cliente.nome.split(' ')[0]}, sou da equipe Diafanís e estou assumindo seu atendimento sobre ${target.area_motivo} (${target.protocolo}).`;
        window.open(
          buildWhatsAppUrl(target.cliente.telefone, msg),
          '_blank',
          'noopener,noreferrer'
        );
        showFeedback(
          'Bot pausado na triagem e WhatsApp aberto para continuação manual do atendimento.'
        );
      } else {
        showFeedback(
          paused
            ? 'Bot pausado para atendimento humano.'
            : 'Bot de coleta retomado para esta triagem.'
        );
      }
    } catch (err) {
      showError(err, 'Não foi possível alternar o estado do bot na API.');
    }
  };

  const performCompleteTriage = async (caseId: string) => {
    try {
      const updated = await concluirTriagem(caseId);
      replaceCaseInState(updated);
      showFeedback(
        'Triagem concluída e arquivada. Os documentos aprovados continuam disponíveis em Por cliente.'
      );
    } catch (err) {
      showError(err, 'Não foi possível concluir a triagem na API.');
    }
  };

  const handleRequestCompleteTriage = (triageCase: TriageCase) => {
    const nonApproved = triageCase.documentos.filter(
      (d) => d.status !== 'Aprovado'
    );
    if (nonApproved.length > 0) {
      setCompleteAlertCase(triageCase);
      return;
    }
    void performCompleteTriage(triageCase.id);
  };

  const handleCreateNewSession = async (payload: NewTriageSessionPayload) => {
    let targetClient = payload.cliente;

    if (payload.isNewClient || !targetClient.id) {
      const cleanedCpf = targetClient.cpf
        ? targetClient.cpf.replace(/\D/g, '')
        : '';
      targetClient = await criarCliente({
        nome: targetClient.nome,
        telefone_whatsapp: targetClient.telefone,
        cpf: cleanedCpf || null,
      });
      setClients((prev) => [targetClient, ...prev]);
    }

    const createdCase = await criarTriagem({
      cliente: targetClient.id,
      processo: payload.processo ? payload.processo.id : null,
      area_motivo: payload.area_motivo,
      documentos_solicitados: payload.documentosSolicitados,
      motivo_relatado: `Coleta iniciada para ${payload.area_motivo}`,
      disparar_whatsapp: payload.dispararWhatsAppImediatamente,
    });

    setCases((prev) => [createdCase, ...prev]);
    setActiveTab('triage');
    showFeedback(
      `Sessão de coleta criada para ${targetClient.nome} (${createdCase.protocolo}).`
    );
  };

  const openNewCollectionModal = (preselectedClientId?: string) => {
    setNewModalClientId(preselectedClientId);
    setIsNewModalOpen(true);
  };

  const openClientVault = (clientId: string) => {
    setVaultClientId(clientId);
    setActiveTab('clients');
  };

  const rejectTargetCase = rejectTarget
    ? cases.find((c) => c.id === rejectTarget.caseId)
    : null;

  return (
    <main className="feature-page documents-page">
      <PageHeader
        title="Documentos"
        icon={IoFolderOutline}
        actions={
          <>
            <button
              type="button"
              className="docs-icon-button"
              aria-label="Atualizar documentos e triagens"
              title="Atualizar"
              disabled={isLoading}
              onClick={() => void loadData()}
            >
              <IoRefreshOutline size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="docs-button docs-button-primary"
              onClick={() => openNewCollectionModal()}
            >
              <IoAddOutline size={18} aria-hidden="true" />
              Nova coleta
            </button>
          </>
        }
      />

      <nav
        className="documents-views"
        role="tablist"
        aria-label="Visões de documentos"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'triage'}
          onClick={() => setActiveTab('triage')}
        >
          <span>Triagem</span>
          <span className="documents-view-count">{metrics.totalActive}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'clients'}
          onClick={() => setActiveTab('clients')}
        >
          <span>Por cliente</span>
          <span className="documents-view-count">{approvedDocuments.length}</span>
        </button>
      </nav>

      {apiError && (
        <div role="alert" className="documents-banner documents-banner-error">
          <span>{apiError}</span>
          <div className="documents-banner-actions">
            <button
              type="button"
              className="docs-button docs-button-sm"
              disabled={isLoading}
              onClick={() => void loadData()}
            >
              Tentar novamente
            </button>
            <button
              type="button"
              className="docs-icon-button"
              aria-label="Fechar aviso de erro"
              onClick={() => setApiError(null)}
            >
              <IoCloseOutline size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {feedbackBanner && (
        <div role="status" className="documents-banner documents-banner-notice">
          <span>{feedbackBanner}</span>
          <button
            type="button"
            className="docs-icon-button"
            aria-label="Fechar aviso"
            onClick={() => setFeedbackBanner(null)}
          >
            <IoCloseOutline size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {activeTab === 'triage' ? (
        <TriageWorkspace
          cases={cases}
          loading={isLoading}
          onApproveDocument={handleApproveDocument}
          onOpenRejectModal={(caseId, documento) =>
            setRejectTarget({ caseId, documento })
          }
          onManualUpload={handleManualUpload}
          onOpenLinkProcess={setLinkProcessTargetCase}
          onToggleBotPause={handleToggleBotPause}
          onRequestCompleteTriage={handleRequestCompleteTriage}
          onOpenClientVault={openClientVault}
        />
      ) : (
        <ClientDocumentsVault
          clients={clients}
          approvedDocuments={approvedDocuments}
          cases={cases}
          processes={processes}
          loading={isLoading}
          initialClientId={vaultClientId}
          onStartCollection={openNewCollectionModal}
        />
      )}

      <NewTriageModal
        isOpen={isNewModalOpen}
        clients={clients}
        processes={processes}
        initialClientId={newModalClientId}
        onClose={() => setIsNewModalOpen(false)}
        onCreateSession={handleCreateNewSession}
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
        clientName={rejectTargetCase?.cliente.nome ?? 'Cliente'}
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

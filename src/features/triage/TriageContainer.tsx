import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  IoAddOutline,
  IoCloseOutline,
  IoCopyOutline,
  IoEllipsisHorizontal,
  IoFolderOutline,
  IoLogoWhatsapp,
  IoRefreshOutline,
} from 'react-icons/io5';
import { Bot } from 'lucide-react';
import { PageHeader } from '@/features/ui/page-header';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/features/ui/dropdown-menu';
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
import { DocumentPreviewDialog } from './DocumentPreview';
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
import { buildWhatsAppUrl } from './utils';
import './documents.css';

export interface TriageContainerProps {
  initialTab?: TriageViewTab;
  initialClientId?: string;
  initialCaseId?: string;
}

export const TriageContainer: React.FC<TriageContainerProps> = ({
  initialTab = 'triage',
  initialClientId,
  initialCaseId,
}) => {
  const [activeTab, setActiveTab] = React.useState<TriageViewTab>(
    initialClientId ? 'clients' : initialTab
  );
  const [vaultClientId, setVaultClientId] = React.useState<string | undefined>(
    initialClientId
  );
  const [selectedCaseFromLink, setSelectedCaseFromLink] = React.useState<
    string | undefined
  >(initialCaseId);

  const [cases, setCases] = React.useState<TriageCase[]>([]);
  const [clients, setClients] = React.useState<Cliente[]>([]);
  const [processes, setProcesses] = React.useState<Processo[]>([]);
  const [approvedDocuments, setApprovedDocuments] = React.useState<Documento[]>(
    []
  );

  const [isLoading, setIsLoading] = React.useState(true);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = React.useState<string | null>(
    null
  );

  // Drawers & dialogs
  const [isNewModalOpen, setIsNewModalOpen] = React.useState(false);
  const [newModalClientId, setNewModalClientId] = React.useState<
    string | undefined
  >(undefined);
  const [linkProcessTargetCase, setLinkProcessTargetCase] =
    React.useState<TriageCase | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<{
    caseId: string;
    documento: Documento;
  } | null>(null);
  const [completeAlertCase, setCompleteAlertCase] =
    React.useState<TriageCase | null>(null);
  const [previewDoc, setPreviewDoc] = React.useState<Documento | null>(null);
  const [handoffDialogCase, setHandoffDialogCase] =
    React.useState<TriageCase | null>(null);
  const [handoffCopyStatus, setHandoffCopyStatus] = React.useState('');

  React.useEffect(() => {
    if (initialCaseId) {
      setActiveTab('triage');
      setSelectedCaseFromLink(initialCaseId);
    } else if (initialClientId) {
      setActiveTab('clients');
      setVaultClientId(initialClientId);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, initialClientId, initialCaseId]);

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
      return doc.status === 'Aprovado' ? [doc, ...without] : without;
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
          : 'Não foi possível carregar documentos e triagens da API.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const waitingForTeamCount = React.useMemo(
    () =>
      cases.filter(
        (c) =>
          !c.arquivado &&
          !c.conversa_bot.bot_pausado &&
          (c.status_triagem === 'Intervenção Manual' ||
            Boolean(c.conversa_bot.alerta_dificuldade))
      ).length,
    [cases]
  );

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
        'Documento aprovado e disponível no acervo permanente do cliente.'
      );
    } catch (err) {
      showError(err, 'Não foi possível aprovar o documento.');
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
      showFeedback('Documento reprovado. Motivo registrado na triagem.');
    } catch (err) {
      showError(err, 'Não foi possível reprovar o documento.');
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
      showFeedback(`Arquivo "${file.name}" anexado à triagem.`);
    } catch (err) {
      showError(err, 'Não foi possível anexar o arquivo.');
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
    showFeedback(`Triagem vinculada ao processo ${targetProcess.numero_cnj}.`);
  };

  const handleAssumeAttendance = async (triageCase: TriageCase) => {
    try {
      const updated = await alternarBotTriagem(
        triageCase.id,
        true,
        'Atendimento assumido pela equipe para continuação pelo WhatsApp.'
      );
      replaceCaseInState(updated);
      setHandoffCopyStatus('');
      setHandoffDialogCase(updated);
    } catch (err) {
      showError(err, 'Não foi possível assumir o atendimento.');
    }
  };

  const handleResumeBot = async (caseId: string) => {
    try {
      const updated = await alternarBotTriagem(
        caseId,
        false,
        'Coleta devolvida ao bot pela equipe.'
      );
      replaceCaseInState(updated);
      showFeedback('Bot retomado para esta coleta.');
    } catch (err) {
      showError(err, 'Não foi possível retomar o bot.');
    }
  };

  const performCompleteTriage = async (caseId: string) => {
    try {
      const updated = await concluirTriagem(caseId);
      replaceCaseInState(updated);
      showFeedback(
        'Triagem concluída. Os documentos aprovados continuam disponíveis em Por cliente.'
      );
    } catch (err) {
      showError(err, 'Não foi possível concluir a triagem.');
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
    setSelectedCaseFromLink(createdCase.id);
    setActiveTab('triage');
    showFeedback(
      `Coleta criada para ${targetClient.nome} (${createdCase.protocolo}).`
    );
  };

  const openNewCollection = (preselectedClientId?: string) => {
    setNewModalClientId(preselectedClientId);
    setIsNewModalOpen(true);
  };

  const openClientVault = (clientId: string) => {
    setVaultClientId(clientId);
    setActiveTab('clients');
  };

  const handoffMessage = handoffDialogCase
    ? `Olá ${handoffDialogCase.cliente.nome.split(' ')[0]}, sou da equipe Diafanís e estou assumindo seu atendimento sobre ${handoffDialogCase.area_motivo} (${handoffDialogCase.protocolo}).`
    : '';

  async function copyHandoffMessage() {
    if (!handoffMessage) return;
    try {
      await navigator.clipboard.writeText(handoffMessage);
      setHandoffCopyStatus('Mensagem copiada.');
    } catch {
      setHandoffCopyStatus('Não foi possível copiar automaticamente.');
    }
  }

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
            <button
              type="button"
              className="docs-btn docs-btn-primary"
              onClick={() => openNewCollection()}
            >
              <IoAddOutline size={18} aria-hidden="true" />
              Nova coleta
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="docs-icon-btn"
                  aria-label="Mais ações"
                >
                  <IoEllipsisHorizontal size={20} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="prisma-theme">
                <DropdownMenuItem
                  disabled={isLoading}
                  onSelect={() => void loadData()}
                >
                  <IoRefreshOutline
                    className="mr-2"
                    size={16}
                    aria-hidden="true"
                  />
                  Atualizar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="docs-top-bar">
        <nav
          className="docs-views"
          role="tablist"
          aria-label="Visões de documentos"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'triage'}
            onClick={() => setActiveTab('triage')}
          >
            Triagem
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clients'}
            onClick={() => setActiveTab('clients')}
          >
            Por cliente
          </button>
        </nav>

        <span
          className={`docs-bot-indicator${
            waitingForTeamCount > 0 ? ' docs-bot-indicator--attention' : ''
          }`}
        >
          <Bot size={16} strokeWidth={1.5} aria-hidden="true" />
          {waitingForTeamCount > 0
            ? `${waitingForTeamCount} ${
                waitingForTeamCount === 1
                  ? 'aguardando equipe'
                  : 'aguardando equipe'
              }`
            : 'Integrado ao bot'}
        </span>
      </div>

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

      {activeTab === 'triage' ? (
        <TriageWorkspace
          cases={cases}
          loading={isLoading}
          initialCaseId={selectedCaseFromLink}
          onApproveDocument={handleApproveDocument}
          onOpenRejectModal={(caseId, documento) =>
            setRejectTarget({ caseId, documento })
          }
          onManualUpload={handleManualUpload}
          onOpenLinkProcess={setLinkProcessTargetCase}
          onAssumeAttendance={handleAssumeAttendance}
          onResumeBot={handleResumeBot}
          onRequestCompleteTriage={handleRequestCompleteTriage}
          onPreviewDocument={setPreviewDoc}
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
          onPreviewDocument={setPreviewDoc}
          onStartCollection={openNewCollection}
        />
      )}

      {/* Diálogo de continuação no WhatsApp após Assumir atendimento */}
      <DialogPrimitive.Root
        open={Boolean(handoffDialogCase)}
        onOpenChange={(open) => {
          if (!open) setHandoffDialogCase(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="docs-dialog-overlay" />
          <DialogPrimitive.Content
            aria-describedby="handoff-dialog-desc"
            className="prisma-theme docs-dialog"
          >
            {handoffDialogCase && (
              <div className="docs-handoff-dialog-body">
                <div className="docs-dialog-header" style={{ width: '100%', marginBottom: 0 }}>
                  <span className="docs-handoff-mark" aria-hidden="true">
                    <IoLogoWhatsapp size={24} />
                  </span>
                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      className="docs-icon-btn"
                      aria-label="Fechar diálogo de atendimento"
                    >
                      <IoCloseOutline size={20} aria-hidden="true" />
                    </button>
                  </DialogPrimitive.Close>
                </div>

                <div>
                  <DialogPrimitive.Title asChild>
                    <h2 style={{ fontSize: 19, fontWeight: 400 }}>
                      Atendimento assumido
                    </h2>
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description
                    id="handoff-dialog-desc"
                    className="docs-dialog-desc"
                    style={{ marginTop: 6, fontSize: 13 }}
                  >
                    O bot foi pausado para{' '}
                    <strong style={{ color: '#e4e4e4', fontWeight: 500 }}>
                      {handoffDialogCase.cliente.nome}
                    </strong>
                    . Continue a conversa diretamente pelo WhatsApp.
                  </DialogPrimitive.Description>
                </div>

                {handoffCopyStatus && (
                  <p role="status" className="docs-inline-notice" style={{ padding: 0 }}>
                    {handoffCopyStatus}
                  </p>
                )}

                <div className="docs-handoff-dialog-actions">
                  {handoffDialogCase.cliente.telefone && (
                    <a
                      className="docs-btn docs-btn-whatsapp"
                      href={buildWhatsAppUrl(
                        handoffDialogCase.cliente.telefone,
                        handoffMessage
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setHandoffDialogCase(null)}
                    >
                      <IoLogoWhatsapp size={17} aria-hidden="true" />
                      Abrir no WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    className="docs-btn"
                    onClick={() => void copyHandoffMessage()}
                  >
                    <IoCopyOutline size={16} aria-hidden="true" />
                    Copiar mensagem
                  </button>
                  <button
                    type="button"
                    className="docs-btn docs-btn-ghost"
                    onClick={() => setHandoffDialogCase(null)}
                  >
                    Continuar aqui
                  </button>
                </div>
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <DocumentPreviewDialog
        documento={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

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

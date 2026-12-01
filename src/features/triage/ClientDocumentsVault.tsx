import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IoAddOutline,
  IoArrowBackOutline,
  IoBusinessOutline,
  IoCheckmarkCircleOutline,
  IoChevronForwardOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoEyeOutline,
  IoFolderOpenOutline,
  IoImageOutline,
  IoPersonOutline,
  IoSearchOutline,
} from 'react-icons/io5';
import { Scale } from 'lucide-react';
import { DocumentPreview } from './DocumentPreview';
import { obterArquivoDocumento } from './api';
import type {
  ClientDocumentGroup,
  Cliente,
  Documento,
  Processo,
  TriageCase,
} from './types';
import {
  formatDocumentDate,
  formatPhoneBR,
  getInitials,
  groupApprovedDocumentsByClient,
  summarizeCnj,
} from './utils';

interface ClientDocumentsVaultProps {
  clients: Cliente[];
  approvedDocuments: Documento[];
  cases: TriageCase[];
  processes: Processo[];
  loading: boolean;
  initialClientId?: string;
  onStartCollection: (clientId: string) => void;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

export function ClientDocumentsVault({
  clients,
  approvedDocuments,
  cases,
  processes,
  loading,
  initialClientId,
  onStartCollection,
}: ClientDocumentsVaultProps) {
  const [search, setSearch] = useState('');
  const [onlyWithDocs, setOnlyWithDocs] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    initialClientId ?? null
  );
  const [detailOpen, setDetailOpen] = useState(Boolean(initialClientId));
  const [docFilter, setDocFilter] = useState('');
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (initialClientId) {
      setSelectedClientId(initialClientId);
      setDetailOpen(true);
      setPreviewDocId(null);
      setDownloadError('');
    }
  }, [initialClientId]);

  const groups = useMemo(
    () => groupApprovedDocumentsByClient(clients, approvedDocuments, cases),
    [clients, approvedDocuments, cases]
  );

  const processById = useMemo(() => {
    const map = new Map<string, Processo>();
    for (const proc of processes) map.set(proc.id, proc);
    return map;
  }, [processes]);

  const triageById = useMemo(() => {
    const map = new Map<string, TriageCase>();
    for (const item of cases) map.set(item.id, item);
    return map;
  }, [cases]);

  const filteredGroups = useMemo(() => {
    const term = normalizeText(search);
    return groups.filter((group) => {
      if (onlyWithDocs && group.documentos.length === 0) return false;
      if (!term) return true;
      const clientMatch =
        normalizeText(group.cliente.nome).includes(term) ||
        normalizeText(group.cliente.cpf || '').includes(term) ||
        normalizeText(group.cliente.cnpj || '').includes(term) ||
        (group.cliente.telefone || '').includes(term);
      if (clientMatch) return true;
      return group.documentos.some((doc) => {
        const proc = doc.processo_id ? processById.get(doc.processo_id) : undefined;
        return (
          normalizeText(doc.tipo_documento).includes(term) ||
          normalizeText(doc.nome).includes(term) ||
          (proc && normalizeText(proc.numero_cnj).includes(term))
        );
      });
    });
  }, [groups, onlyWithDocs, search, processById]);

  const selectedGroup: ClientDocumentGroup | undefined = useMemo(
    () => groups.find((g) => g.cliente.id === selectedClientId),
    [groups, selectedClientId]
  );

  const visibleClientDocs = useMemo(() => {
    if (!selectedGroup) return [];
    const term = normalizeText(docFilter);
    if (!term) return selectedGroup.documentos;
    return selectedGroup.documentos.filter((doc) => {
      const proc = doc.processo_id ? processById.get(doc.processo_id) : undefined;
      return (
        normalizeText(doc.tipo_documento).includes(term) ||
        normalizeText(doc.nome).includes(term) ||
        (proc && normalizeText(proc.numero_cnj).includes(term))
      );
    });
  }, [selectedGroup, docFilter, processById]);

  useEffect(() => {
    if (!selectedClientId || !window.matchMedia('(max-width: 760px)').matches) return;
    if (detailOpen) headingRef.current?.focus();
  }, [selectedClientId, detailOpen]);

  function selectClient(clientId: string) {
    setSelectedClientId(clientId);
    setDetailOpen(true);
    setDocFilter('');
    setPreviewDocId(null);
    setDownloadError('');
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

  const clientsWithApprovedCount = useMemo(
    () => groups.filter((g) => g.documentos.length > 0).length,
    [groups]
  );

  return (
    <section aria-label="Acervo de documentos aprovados por cliente">
      {initialClientId && !loading && !selectedGroup && (
        <div role="alert" className="documents-banner documents-banner-error">
          <span>Cliente não encontrado. Selecione outro cliente na lista.</span>
        </div>
      )}

      <div className="documents-toolbar">
        <div className="documents-toolbar-controls">
          <label className="documents-search">
            <IoSearchOutline size={16} aria-hidden="true" />
            <input
              type="text"
              aria-label="Buscar cliente ou documento aprovado"
              placeholder="Buscar cliente, documento ou CNJ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="documents-toggle">
            <input
              type="checkbox"
              checked={onlyWithDocs}
              onChange={(e) => setOnlyWithDocs(e.target.checked)}
            />
            <span>Somente com documentos aprovados ({clientsWithApprovedCount})</span>
          </label>
        </div>
        <span className="documents-section-note">
          {approvedDocuments.length}{' '}
          {approvedDocuments.length === 1
            ? 'documento aprovado no acervo'
            : 'documentos aprovados no acervo'}
        </span>
      </div>

      <div
        className="documents-workspace"
        data-detail-open={detailOpen && Boolean(selectedGroup)}
      >
        <aside className="documents-sidebar" aria-label="Clientes com documentos">
          {loading ? (
            <p className="documents-state" role="status">
              Carregando documentos aprovados…
            </p>
          ) : filteredGroups.length === 0 ? (
            <p className="documents-state">
              {groups.length === 0
                ? 'Nenhum cliente cadastrado.'
                : 'Nenhum cliente ou documento encontrado para este filtro.'}
            </p>
          ) : (
            <div className="documents-list">
              {filteredGroups.map((group) => {
                const isSelected = selectedClientId === group.cliente.id;
                const count = group.documentos.length;
                const isCompany = group.cliente.tipo_pessoa === 'PJ';
                const EntityIcon = isCompany ? IoBusinessOutline : IoPersonOutline;
                return (
                  <button
                    key={group.cliente.id}
                    type="button"
                    className={`documents-list-item${isSelected ? ' is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => selectClient(group.cliente.id)}
                  >
                    <div className="documents-list-person">
                      <span className="documents-avatar" aria-hidden="true">
                        <EntityIcon size={17} />
                      </span>
                      <div className="documents-list-meta">
                        <strong>{group.cliente.nome}</strong>
                        <span
                          className={`documents-status-text ${
                            count > 0
                              ? 'documents-status-text--approved'
                              : 'documents-status-text--neutral'
                          }`}
                        >
                          {count > 0
                            ? `${count} ${count === 1 ? 'documento aprovado' : 'documentos aprovados'}`
                            : 'Nenhum documento aprovado'}
                        </span>
                      </div>
                    </div>
                    <span className="documents-list-trailing" aria-hidden="true">
                      <IoChevronForwardOutline size={16} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="documents-detail" aria-label="Documentos aprovados do cliente">
          {!selectedGroup ? (
            <div className="documents-empty">
              <IoFolderOpenOutline size={38} aria-hidden="true" />
              <h2>Cada cliente, seus documentos.</h2>
              <p>
                Selecione um cliente ao lado para consultar, visualizar ou baixar todos os
                documentos já aprovados — mesmo após a conclusão da triagem.
              </p>
            </div>
          ) : (
            <>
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
                    {getInitials(selectedGroup.cliente.nome)}
                  </span>
                  <div>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {selectedGroup.cliente.nome}
                    </h2>
                    <div className="documents-detail-sub">
                      <span>
                        {selectedGroup.cliente.tipo_pessoa === 'PJ' && selectedGroup.cliente.cnpj
                          ? `CNPJ ${selectedGroup.cliente.cnpj}`
                          : `CPF ${selectedGroup.cliente.cpf}`}
                      </span>
                      {selectedGroup.cliente.telefone && (
                        <span>{formatPhoneBR(selectedGroup.cliente.telefone)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="documents-detail-header-actions">
                  <span
                    className={`documents-pill${
                      selectedGroup.documentos.length > 0 ? ' documents-pill--approved' : ''
                    }`}
                  >
                    <IoCheckmarkCircleOutline size={14} aria-hidden="true" />
                    {selectedGroup.documentos.length}{' '}
                    {selectedGroup.documentos.length === 1
                      ? 'documento aprovado'
                      : 'documentos aprovados'}
                  </span>
                  <button
                    type="button"
                    className="docs-button docs-button-sm"
                    onClick={() => onStartCollection(selectedGroup.cliente.id)}
                  >
                    <IoAddOutline size={15} aria-hidden="true" />
                    Nova coleta
                  </button>
                </div>
              </header>

              {downloadError && (
                <div role="alert" className="documents-banner documents-banner-error">
                  <span>{downloadError}</span>
                </div>
              )}

              <div className="documents-section">
                {selectedGroup.documentos.length === 0 ? (
                  <div className="documents-empty" style={{ minHeight: 240 }}>
                    <IoDocumentTextOutline size={34} aria-hidden="true" />
                    <h2>Nenhum documento aprovado</h2>
                    <p>
                      Os arquivos aprovados nas triagens deste cliente ficam reunidos aqui
                      para consulta e reuso futuro.
                    </p>
                    <button
                      type="button"
                      className="docs-button docs-button-primary"
                      onClick={() => onStartCollection(selectedGroup.cliente.id)}
                    >
                      <IoAddOutline size={16} aria-hidden="true" />
                      Iniciar nova coleta
                    </button>
                  </div>
                ) : (
                  <>
                    {selectedGroup.documentos.length > 1 && (
                      <div className="documents-vault-filter">
                        <label className="documents-search">
                          <IoSearchOutline size={15} aria-hidden="true" />
                          <input
                            type="text"
                            aria-label="Filtrar documentos deste cliente"
                            placeholder="Filtrar por tipo, arquivo ou CNJ"
                            value={docFilter}
                            onChange={(e) => setDocFilter(e.target.value)}
                          />
                        </label>
                      </div>
                    )}

                    {visibleClientDocs.length === 0 ? (
                      <p className="documents-state">
                        Nenhum documento aprovado corresponde ao filtro informado.
                      </p>
                    ) : (
                      <div className="documents-file-list">
                        {visibleClientDocs.map((doc) => {
                          const linkedProcess = doc.processo_id
                            ? processById.get(doc.processo_id)
                            : undefined;
                          const originTriage = doc.triagem_id
                            ? triageById.get(doc.triagem_id)
                            : undefined;
                          const isPreviewOpen = previewDocId === doc.id;
                          const FileIcon =
                            doc.formato === 'image'
                              ? IoImageOutline
                              : IoDocumentTextOutline;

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
                                      <span className="documents-status-text documents-status-text--approved" style={{ marginTop: 0 }}>
                                        <IoCheckmarkCircleOutline size={14} aria-hidden="true" />
                                        Aprovado
                                      </span>
                                      <span>{doc.nome}</span>
                                      {doc.tamanho && <span>{doc.tamanho}</span>}
                                      <span>{formatDocumentDate(doc.updated_at || doc.created_at)}</span>
                                      {linkedProcess && (
                                        <span className="inline-flex items-center gap-1">
                                          <Scale size={12} strokeWidth={1.5} aria-hidden="true" />
                                          {summarizeCnj(linkedProcess.numero_cnj)}
                                        </span>
                                      )}
                                      {originTriage && (
                                        <span>
                                          {originTriage.arquivado
                                            ? `Triagem concluída · ${originTriage.area_motivo}`
                                            : `Triagem ativa · ${originTriage.area_motivo}`}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="documents-file-actions">
                                  <button
                                    type="button"
                                    className="docs-icon-button"
                                    aria-label={
                                      isPreviewOpen
                                        ? `Fechar prévia de ${doc.tipo_documento}`
                                        : `Visualizar ${doc.tipo_documento}`
                                    }
                                    title={isPreviewOpen ? 'Fechar prévia' : 'Visualizar documento'}
                                    aria-pressed={isPreviewOpen}
                                    onClick={() =>
                                      setPreviewDocId((current) =>
                                        current === doc.id ? null : doc.id
                                      )
                                    }
                                  >
                                    <IoEyeOutline size={17} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className="docs-icon-button"
                                    aria-label={`Baixar ${doc.tipo_documento}`}
                                    title="Baixar documento"
                                    disabled={downloadingId === doc.id}
                                    onClick={() => void handleDownload(doc)}
                                  >
                                    <IoDownloadOutline size={17} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              {isPreviewOpen && <DocumentPreview documento={doc} />}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </section>
  );
}

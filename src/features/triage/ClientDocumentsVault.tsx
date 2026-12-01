import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IoAddOutline,
  IoArrowBackOutline,
  IoBusinessOutline,
  IoCheckmarkOutline,
  IoChevronForwardOutline,
  IoDocumentTextOutline,
  IoDownloadOutline,
  IoEyeOutline,
  IoFolderOpenOutline,
  IoImageOutline,
  IoOptionsOutline,
  IoPersonOutline,
  IoSearchOutline,
} from 'react-icons/io5';
import { Scale } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/ui/popover';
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
  onPreviewDocument: (doc: Documento) => void;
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
  onPreviewDocument,
  onStartCollection,
}: ClientDocumentsVaultProps) {
  const [search, setSearch] = useState('');
  const [onlyWithDocs, setOnlyWithDocs] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    initialClientId ?? null
  );
  const [detailOpen, setDetailOpen] = useState(Boolean(initialClientId));
  const [docFilter, setDocFilter] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (initialClientId) {
      setSelectedClientId(initialClientId);
      setDetailOpen(true);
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
        const proc = doc.processo_id
          ? processById.get(doc.processo_id)
          : undefined;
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
    if (!selectedClientId || !window.matchMedia('(max-width: 760px)').matches)
      return;
    if (detailOpen) headingRef.current?.focus();
  }, [selectedClientId, detailOpen]);

  function selectClient(clientId: string) {
    setSelectedClientId(clientId);
    setDetailOpen(true);
    setDocFilter('');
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

  const withDocsCount = useMemo(
    () => groups.filter((g) => g.documentos.length > 0).length,
    [groups]
  );

  return (
    <section aria-label="Acervo de documentos aprovados por cliente">
      {initialClientId && !loading && !selectedGroup && (
        <p role="alert" className="docs-inline-error">
          Cliente não encontrado. Selecione outro cliente na lista.
        </p>
      )}

      <div
        className="docs-workspace"
        data-detail-open={detailOpen && Boolean(selectedGroup)}
      >
        <aside className="docs-sidebar" aria-label="Clientes com documentos">
          <div className="docs-sidebar-tools">
            <label className="docs-search">
              <IoSearchOutline size={17} aria-hidden="true" />
              <input
                type="text"
                aria-label="Buscar cliente ou documento aprovado"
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
                  aria-label="Filtrar acervo de clientes"
                  title="Filtros"
                >
                  <IoOptionsOutline size={18} aria-hidden="true" />
                  {onlyWithDocs && (
                    <span className="docs-filter-dot" aria-hidden="true" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="prisma-theme docs-filter-popover"
                align="end"
                aria-label="Filtros do acervo"
              >
                <div className="docs-filter-group">
                  <button
                    type="button"
                    aria-pressed={!onlyWithDocs}
                    onClick={() => setOnlyWithDocs(false)}
                  >
                    Todos os clientes
                    <span>{groups.length}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={onlyWithDocs}
                    onClick={() => setOnlyWithDocs(true)}
                  >
                    Com documentos aprovados
                    <span>{withDocsCount}</span>
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div className="docs-list">
            {loading ? (
              <p className="docs-state-text" role="status">
                Carregando clientes…
              </p>
            ) : filteredGroups.length === 0 ? (
              <p className="docs-state-text">
                {groups.length === 0
                  ? 'Nenhum cliente cadastrado.'
                  : 'Nenhum cliente ou documento encontrado.'}
              </p>
            ) : (
              filteredGroups.map((group) => {
                const isSelected = selectedClientId === group.cliente.id;
                const count = group.documentos.length;
                const EntityIcon =
                  group.cliente.tipo_pessoa === 'PJ'
                    ? IoBusinessOutline
                    : IoPersonOutline;
                return (
                  <button
                    key={group.cliente.id}
                    type="button"
                    className={`docs-row-btn${isSelected ? ' is-selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => selectClient(group.cliente.id)}
                  >
                    <div className="docs-row-identity">
                      <span className="docs-avatar" aria-hidden="true">
                        <EntityIcon size={17} />
                      </span>
                      <div className="docs-row-text">
                        <strong>{group.cliente.nome}</strong>
                        <span
                          className={`docs-row-status${
                            count > 0 ? ' docs-row-status--green' : ''
                          }`}
                        >
                          {count > 0
                            ? `${count} ${
                                count === 1
                                  ? 'documento aprovado'
                                  : 'documentos aprovados'
                              }`
                            : 'Sem documentos aprovados'}
                        </span>
                      </div>
                    </div>
                    <span className="docs-row-trailing" aria-hidden="true">
                      <IoChevronForwardOutline size={16} />
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          className="docs-detail"
          aria-label="Documentos aprovados do cliente"
        >
          {!selectedGroup ? (
            <div className="docs-empty">
              <IoFolderOpenOutline size={36} aria-hidden="true" />
              <h2>Cada cliente, seus documentos.</h2>
              <p>
                Selecione um cliente ao lado para consultar e baixar os
                documentos aprovados em qualquer triagem anterior.
              </p>
            </div>
          ) : (
            <>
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
                    {getInitials(selectedGroup.cliente.nome)}
                  </span>
                  <div>
                    <h2 ref={headingRef} tabIndex={-1}>
                      {selectedGroup.cliente.nome}
                    </h2>
                    <div className="docs-detail-meta">
                      <span>
                        {selectedGroup.cliente.tipo_pessoa === 'PJ' &&
                        selectedGroup.cliente.cnpj
                          ? `CNPJ ${selectedGroup.cliente.cnpj}`
                          : `CPF ${selectedGroup.cliente.cpf}`}
                      </span>
                      {selectedGroup.cliente.telefone && (
                        <span>
                          {formatPhoneBR(selectedGroup.cliente.telefone)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="docs-detail-right">
                  <span
                    className={`docs-status-label${
                      selectedGroup.documentos.length > 0
                        ? ' docs-status-label--green'
                        : ''
                    }`}
                  >
                    {selectedGroup.documentos.length}{' '}
                    {selectedGroup.documentos.length === 1
                      ? 'aprovado'
                      : 'aprovados'}
                  </span>
                  <button
                    type="button"
                    className="docs-btn docs-btn-sm"
                    onClick={() => onStartCollection(selectedGroup.cliente.id)}
                  >
                    <IoAddOutline size={15} aria-hidden="true" />
                    Nova coleta
                  </button>
                </div>
              </header>

              {downloadError && (
                <p role="alert" className="docs-inline-error" style={{ paddingTop: 16 }}>
                  {downloadError}
                </p>
              )}

              <div className="docs-block">
                {selectedGroup.documentos.length === 0 ? (
                  <div className="docs-empty" style={{ minHeight: 260 }}>
                    <IoDocumentTextOutline size={32} aria-hidden="true" />
                    <h2>Nenhum documento aprovado</h2>
                    <p>
                      Os arquivos aprovados nas triagens deste cliente ficam
                      guardados aqui para uso futuro.
                    </p>
                    <button
                      type="button"
                      className="docs-btn docs-btn-primary"
                      onClick={() => onStartCollection(selectedGroup.cliente.id)}
                    >
                      <IoAddOutline size={16} aria-hidden="true" />
                      Iniciar coleta
                    </button>
                  </div>
                ) : (
                  <>
                    {selectedGroup.documentos.length > 1 && (
                      <label className="docs-vault-subsearch">
                        <IoSearchOutline size={15} aria-hidden="true" />
                        <input
                          type="text"
                          aria-label="Filtrar documentos deste cliente"
                          placeholder="Filtrar por tipo, arquivo ou CNJ"
                          value={docFilter}
                          onChange={(e) => setDocFilter(e.target.value)}
                        />
                      </label>
                    )}

                    {visibleClientDocs.length === 0 ? (
                      <p className="docs-state-text">
                        Nenhum documento aprovado corresponde ao filtro.
                      </p>
                    ) : (
                      visibleClientDocs.map((doc) => {
                        const linkedProcess = doc.processo_id
                          ? processById.get(doc.processo_id)
                          : undefined;
                        const originTriage = doc.triagem_id
                          ? triageById.get(doc.triagem_id)
                          : undefined;
                        const FileIcon =
                          doc.formato === 'image'
                            ? IoImageOutline
                            : IoDocumentTextOutline;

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
                                <span className="docs-file-state docs-file-state--approved">
                                  <IoCheckmarkOutline
                                    size={14}
                                    aria-hidden="true"
                                  />
                                  Aprovado
                                </span>
                                <span>{doc.nome}</span>
                                <span>
                                  {formatDocumentDate(
                                    doc.updated_at || doc.created_at
                                  )}
                                </span>
                                {linkedProcess && (
                                  <span className="inline-flex items-center gap-1">
                                    <Scale
                                      size={12}
                                      strokeWidth={1.5}
                                      aria-hidden="true"
                                    />
                                    {summarizeCnj(linkedProcess.numero_cnj)}
                                  </span>
                                )}
                                {originTriage && (
                                  <span>{originTriage.area_motivo}</span>
                                )}
                              </div>
                            </div>
                            <div className="docs-file-actions">
                              <button
                                type="button"
                                className="docs-file-icon-btn"
                                aria-label={`Visualizar ${doc.tipo_documento}`}
                                title="Visualizar documento"
                                onClick={() => onPreviewDocument(doc)}
                              >
                                <IoEyeOutline size={18} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="docs-file-icon-btn"
                                aria-label={`Baixar ${doc.tipo_documento}`}
                                title="Baixar documento"
                                disabled={downloadingId === doc.id}
                                onClick={() => void handleDownload(doc)}
                              >
                                <IoDownloadOutline
                                  size={18}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </div>
                        );
                      })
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

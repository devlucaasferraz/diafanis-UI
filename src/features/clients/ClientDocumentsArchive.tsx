import { useEffect, useRef, useState } from 'react';
import { IoAddOutline, IoArrowBackOutline, IoDocumentTextOutline, IoDownloadOutline, IoEyeOutline, IoImageOutline, IoSearchOutline } from 'react-icons/io5';
import { criarDocumentoManual, listarDocumentos, obterArquivoDocumento } from '@/features/triage/api';
import { DocumentDropzone } from '@/features/triage/DocumentDropzone';
import { DocumentPreviewDialog } from '@/features/triage/DocumentPreview';
import { formatDocumentDate } from '@/features/triage/utils';
import type { Documento } from '@/features/triage/types';
import { normalizeSearch } from './utils';
import type { ClientRecord } from './types';
import '@/features/triage/documents.css';

/** Acervo permanente do cliente: não depende de sessão de triagem ou de seu status. */
export function ClientDocumentsArchive({ client, onBack, onBusyChange }: {
  client: ClientRecord; onBack: () => void; onBusyChange: (busy: boolean) => void;
}) {
  const [documents, setDocuments] = useState<Documento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<Documento | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => { headingRef.current?.focus(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    listarDocumentos({ cliente: client.id }, controller.signal).then(data => {
      if (!controller.signal.aborted) setDocuments(data.filter(doc => doc.cliente_id === client.id && Boolean(doc.url_arquivo)));
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o acervo.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [client.id, attempt]);

  async function upload(payload: { tipo_documento: string; arquivo: File; processo: string | null }) {
    setUploading(true); onBusyChange(true); setNotice('');
    try {
      const document = await criarDocumentoManual({ ...payload, cliente: client.id, status: 'PENDENTE' });
      setDocuments(current => [document, ...current.filter(item => item.id !== document.id)]);
      setUploadOpen(false); setSearch('');
      setNotice('Documento salvo no acervo do cliente.');
    } finally { setUploading(false); onBusyChange(false); }
  }

  async function download(doc: Documento) {
    setDownloading(doc.id); setError('');
    try {
      const blob = await obterArquivoDocumento(doc.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = doc.nome || doc.tipo_documento;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível baixar o arquivo.'); }
    finally { setDownloading(null); }
  }

  const term = normalizeSearch(search);
  const visible = documents.filter(doc => normalizeSearch(`${doc.nome} ${doc.tipo_documento}`).includes(term))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return <section className="client-archive" aria-label="Acervo do cliente">
    <button type="button" className="client-archive-back" disabled={uploading} onClick={onBack}><IoArrowBackOutline aria-hidden="true" />Visão geral</button>
    <div className="client-archive-heading"><h3 ref={headingRef} tabIndex={-1}>Documentos do cliente</h3><button className="clients-button" type="button" disabled={uploading || loading || Boolean(error)} onClick={() => setUploadOpen(value => !value)}><IoAddOutline aria-hidden="true" />Anexar</button></div>
    {notice && <p className="client-registry-notice" role="status">{notice}</p>}
    {error && <div className="client-archive-error" role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></div>}
    {loading ? <p className="client-archive-state" role="status">Carregando acervo…</p> : <>
      {uploadOpen && <DocumentDropzone clientName={client.fullName} processes={[]} onUpload={upload} onCancel={() => setUploadOpen(false)} />}
      {documents.length > 0 && <label className="client-archive-search"><IoSearchOutline aria-hidden="true" /><input aria-label="Buscar no acervo do cliente" placeholder="Buscar documento" value={search} onChange={event => setSearch(event.target.value)} /></label>}
      {!error && visible.length === 0 && <p className="client-archive-state">{documents.length ? 'Nenhum documento encontrado.' : 'Nenhum arquivo salvo para este cliente.'}</p>}
      {visible.map(doc => <article key={doc.id} className="client-archive-file">
        {doc.formato === 'image' ? <IoImageOutline size={22} aria-hidden="true" /> : <IoDocumentTextOutline size={22} aria-hidden="true" />}
        <div><strong>{doc.tipo_documento}</strong><span>{doc.nome}</span><small>{formatDocumentDate(doc.created_at)}{doc.status !== 'Aprovado' ? ` · ${doc.status}` : ''}</small></div>
        <div className="client-archive-file-actions"><button className="client-icon-button" type="button" aria-label={`Visualizar ${doc.tipo_documento}`} onClick={() => setPreview(doc)}><IoEyeOutline size={17} aria-hidden="true" /></button><button className="client-icon-button" type="button" aria-label={`Baixar ${doc.tipo_documento}`} disabled={downloading === doc.id} onClick={() => void download(doc)}><IoDownloadOutline size={17} aria-hidden="true" /></button></div>
      </article>)}
    </>}
    <DocumentPreviewDialog documento={preview} onClose={() => setPreview(null)} />
  </section>;
}

import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  IoCloseOutline,
  IoCloudUploadOutline,
  IoDocumentTextOutline,
  IoImageOutline,
} from 'react-icons/io5';
import type { Processo } from './types';
import { formatFileSize } from './utils';

const QUICK_DOC_TYPES = [
  'RG / CPF',
  'Comprovante de residência',
  'Procuração',
  'Contrato',
  'Extrato CNIS',
];

const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function isSupportedFile(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) return true;
  return /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
}

function suggestDocumentType(filename: string): string {
  const stem = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stem) return '';
  return stem.charAt(0).toUpperCase() + stem.slice(1);
}

interface DocumentDropzoneProps {
  clientName: string;
  processes: Processo[];
  onUpload: (payload: {
    tipo_documento: string;
    arquivo: File;
    processo: string | null;
  }) => Promise<void>;
  onCancel?: () => void;
}

export function DocumentDropzone({
  clientName,
  processes,
  onUpload,
  onCancel,
}: DocumentDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState('');
  const [processId, setProcessId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  function pickFile(candidate: File | undefined) {
    if (!candidate) return;
    if (!isSupportedFile(candidate)) {
      setError('Envie um arquivo PDF, JPG, PNG ou WebP.');
      return;
    }
    setError('');
    setFile(candidate);
    if (!docType.trim()) {
      setDocType(suggestDocumentType(candidate.name));
    }
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    pickFile(event.target.files?.[0]);
    event.target.value = '';
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) {
      setError('Arraste ou selecione um arquivo para continuar.');
      return;
    }
    if (!docType.trim()) {
      setError('Informe o tipo do documento.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onUpload({
        tipo_documento: docType.trim(),
        arquivo: file,
        processo: processId || null,
      });
      setFile(null);
      setDocType('');
      setProcessId('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o documento.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isImage = Boolean(
    file &&
      (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name))
  );

  return (
    <form className="docs-dropzone-panel" onSubmit={(e) => void handleSubmit(e)}>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        data-testid="manual-document-input"
        className="sr-only"
        onChange={handleInputChange}
      />

      {!file ? (
        <div
          role="button"
          tabIndex={0}
          aria-label={`Arrastar ou selecionar documento para ${clientName}`}
          className={`docs-dropzone${dragging ? ' is-dragging' : ''}`}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <IoCloudUploadOutline size={26} aria-hidden="true" />
          <strong>
            {dragging
              ? 'Solte o arquivo para anexar'
              : 'Arraste um documento aqui ou clique para selecionar'}
          </strong>
          <span>PDF, JPG, PNG ou WebP · salvo diretamente na pasta de {clientName}</span>
        </div>
      ) : (
        <div className="docs-dropzone-file">
          <div className="docs-dropzone-file-meta">
            {isImage ? (
              <IoImageOutline size={20} aria-hidden="true" />
            ) : (
              <IoDocumentTextOutline size={20} aria-hidden="true" />
            )}
            <div>
              <strong>{file.name}</strong>
              <small>{formatFileSize(file.size) || 'Arquivo pronto'}</small>
            </div>
          </div>
          <button
            type="button"
            className="docs-icon-btn"
            aria-label="Remover arquivo selecionado"
            disabled={submitting}
            onClick={() => setFile(null)}
          >
            <IoCloseOutline size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {file && (
        <div className="docs-dropzone-fields">
          <div className="docs-field">
            <label htmlFor="manual-doc-type">Tipo do documento</label>
            <input
              id="manual-doc-type"
              type="text"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              placeholder="Ex.: RG / CPF, Procuração, Comprovante de residência"
            />
          </div>

          <div
            className="docs-dropzone-suggestions"
            role="group"
            aria-label="Sugestões de tipo de documento"
          >
            {QUICK_DOC_TYPES.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                aria-pressed={docType === suggestion}
                onClick={() => setDocType(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>

          {processes.length > 0 && (
            <div className="docs-field">
              <label htmlFor="manual-doc-process">
                Vincular a processo (opcional)
              </label>
              <select
                id="manual-doc-process"
                value={processId}
                onChange={(e) => setProcessId(e.target.value)}
              >
                <option value="">Sem processo vinculado</option>
                {processes.map((proc) => (
                  <option key={proc.id} value={proc.id}>
                    {proc.numero_cnj} — {proc.vara}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="docs-form-actions">
            {onCancel && (
              <button
                type="button"
                className="docs-btn docs-btn-sm"
                disabled={submitting}
                onClick={onCancel}
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="docs-btn docs-btn-primary docs-btn-sm"
              disabled={submitting}
            >
              {submitting ? 'Salvando…' : 'Salvar documento'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="docs-form-error" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
    </form>
  );
}

import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { IoCloseOutline, IoDownloadOutline } from 'react-icons/io5';
import type { Documento } from './types';
import { obterArquivoDocumento } from './api';

type Preview = { url: string; image: boolean };

export function DocumentPreview({ documento }: { documento: Documento }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setPreview(null);
    setError('');

    obterArquivoDocumento(documento.id, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ url: objectUrl, image: blob.type.startsWith('image/') });
      })
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Não foi possível carregar o arquivo.'
          );
        }
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documento.id, documento.updated_at]);

  if (error) {
    return (
      <p role="alert" className="docs-form-error">
        {error}
      </p>
    );
  }
  if (!preview) {
    return (
      <p role="status" className="docs-form-note">
        Carregando arquivo…
      </p>
    );
  }

  return (
    <div className="docs-preview-wrap">
      {preview.image ? (
        <img
          src={preview.url}
          alt={documento.nome}
          className="docs-preview-media"
        />
      ) : (
        <iframe
          src={preview.url}
          title={documento.nome}
          className="docs-preview-media"
        />
      )}
      <div className="docs-preview-footer">
        <span>{documento.nome}</span>
        <a
          href={preview.url}
          download={documento.nome}
          className="docs-preview-link"
        >
          <IoDownloadOutline size={15} aria-hidden="true" />
          Baixar original
        </a>
      </div>
    </div>
  );
}

export function DocumentPreviewDialog({
  documento,
  onClose,
}: {
  documento: Documento | null;
  onClose: () => void;
}) {
  return (
    <DialogPrimitive.Root
      open={Boolean(documento)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="docs-dialog-overlay" />
        <DialogPrimitive.Content
          aria-describedby="doc-preview-desc"
          className="prisma-theme docs-dialog docs-dialog--preview"
        >
          {documento && (
            <>
              <div className="docs-dialog-header">
                <div>
                  <DialogPrimitive.Title asChild>
                    <h2>{documento.tipo_documento}</h2>
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description
                    id="doc-preview-desc"
                    className="docs-dialog-desc"
                  >
                    {documento.nome}
                  </DialogPrimitive.Description>
                </div>
                <DialogPrimitive.Close asChild>
                  <button
                    type="button"
                    className="docs-icon-btn"
                    aria-label="Fechar prévia do documento"
                  >
                    <IoCloseOutline size={20} aria-hidden="true" />
                  </button>
                </DialogPrimitive.Close>
              </div>
              <DocumentPreview documento={documento} />
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

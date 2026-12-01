import { useEffect, useState } from 'react';
import { IoDownloadOutline } from 'react-icons/io5';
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
      <p role="alert" className="documents-preview-error">
        {error}
      </p>
    );
  }
  if (!preview) {
    return (
      <p role="status" className="documents-preview-state">
        Carregando arquivo…
      </p>
    );
  }

  return (
    <div className="documents-preview-wrap">
      {preview.image ? (
        <img
          src={preview.url}
          alt={documento.nome}
          className="documents-preview-media"
        />
      ) : (
        <iframe
          src={preview.url}
          title={documento.nome}
          className="documents-preview-media"
        />
      )}
      <div className="documents-preview-footer">
        <span>{documento.nome}</span>
        <a
          href={preview.url}
          download={documento.nome}
          className="documents-preview-link"
        >
          <IoDownloadOutline size={15} aria-hidden="true" />
          Baixar original
        </a>
      </div>
    </div>
  );
}

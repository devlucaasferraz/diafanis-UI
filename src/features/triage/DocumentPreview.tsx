import { useEffect, useState } from 'react';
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
      .then(blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ url: objectUrl, image: blob.type.startsWith('image/') });
      })
      .catch(reason => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Não foi possível carregar o arquivo.');
        }
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documento.id, documento.updated_at]);

  if (error) return <p role="alert" className="text-xs text-destructive">{error}</p>;
  if (!preview) return <p role="status" className="text-xs text-muted-foreground">Carregando arquivo…</p>;
  return <div className="rounded-lg border border-border/50 bg-muted/20 overflow-hidden">
    {preview.image
      ? <img src={preview.url} alt={documento.nome} className="w-full max-h-64 object-contain bg-background" />
      : <iframe src={preview.url} title={documento.nome} className="w-full h-64 bg-background" />}
    <a href={preview.url} download={documento.nome} className="inline-block p-2 text-xs font-semibold text-primary hover:underline">
      Baixar original
    </a>
  </div>;
}

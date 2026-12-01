import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { IoCloseOutline } from 'react-icons/io5';
import type { Documento } from './types';

interface RejectDocumentModalProps {
  isOpen: boolean;
  documento: Documento | null;
  clientName: string;
  onClose: () => void;
  onConfirmReject: (
    documentId: string,
    customReason: string,
    notifyViaWhatsApp: boolean
  ) => void;
}

export const RejectDocumentModal: React.FC<RejectDocumentModalProps> = ({
  isOpen,
  documento,
  clientName,
  onClose,
  onConfirmReject,
}) => {
  const [message, setMessage] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (isOpen && documento) {
      setMessage(
        documento.motivo_reprovacao ||
          `Olá ${clientName.split(' ')[0]}, verificamos o documento "${documento.tipo_documento}", mas a imagem ficou ilegível ou cortada. Poderia enviar uma nova foto em local bem iluminado?`
      );
      setError('');
    }
  }, [isOpen, documento, clientName]);

  if (!documento) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Informe o motivo da reprovação ou a instrução de reenvio.');
      return;
    }
    onConfirmReject(documento.id, message.trim(), false);
    onClose();
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="docs-dialog-overlay" />
        <DialogPrimitive.Content
          aria-describedby="reject-doc-description"
          className="prisma-theme docs-dialog"
        >
          <div className="docs-dialog-header">
            <div>
              <DialogPrimitive.Title asChild>
                <h2>Reprovar documento</h2>
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                id="reject-doc-description"
                className="docs-dialog-desc"
              >
                {documento.tipo_documento} · {documento.nome}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="docs-icon-btn"
                aria-label="Fechar modal de reprovação"
              >
                <IoCloseOutline size={20} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <form onSubmit={handleSubmit} className="docs-form" style={{ marginTop: 0 }}>
            <div className="docs-field">
              <label htmlFor="reject-custom-message">
                Motivo ou orientação para {clientName}
              </label>
              <textarea
                id="reject-custom-message"
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError('');
                }}
                aria-invalid={Boolean(error)}
              />
              {error && (
                <p role="alert" className="docs-form-error">
                  {error}
                </p>
              )}
            </div>

            <label className="docs-filter-check">
              <input
                type="checkbox"
                checked={false}
                disabled
                readOnly
                aria-label="Enviar solicitação de reenvio no WhatsApp"
              />
              <span className="docs-form-note">
                Envio automático pelo WhatsApp indisponível. O motivo será
                registrado sem disparo automático.
              </span>
            </label>

            <div className="docs-form-actions">
              <button type="button" className="docs-btn" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="docs-btn docs-btn-danger">
                Confirmar reprovação
              </button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

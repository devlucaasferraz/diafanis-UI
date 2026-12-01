import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { IoCloseOutline } from 'react-icons/io5';
import type { Documento } from './types';

interface CompleteTriageAlertModalProps {
  isOpen: boolean;
  clientName: string;
  nonApprovedDocuments: Documento[];
  onClose: () => void;
  onForceComplete: () => void;
}

export const CompleteTriageAlertModal: React.FC<
  CompleteTriageAlertModalProps
> = ({
  isOpen,
  clientName,
  nonApprovedDocuments,
  onClose,
  onForceComplete,
}) => {
  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="docs-dialog-overlay" />
        <DialogPrimitive.Content
          aria-describedby="complete-triage-alert-desc"
          className="prisma-theme docs-dialog"
        >
          <div className="docs-dialog-header">
            <div>
              <DialogPrimitive.Title asChild>
                <h2>Concluir com pendências?</h2>
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                id="complete-triage-alert-desc"
                className="docs-dialog-desc"
              >
                A coleta de {clientName} ainda tem {nonApprovedDocuments.length}{' '}
                {nonApprovedDocuments.length === 1
                  ? 'documento pendente ou reprovado'
                  : 'documentos pendentes ou reprovados'}
                .
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="docs-icon-btn" aria-label="Fechar">
                <IoCloseOutline size={20} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="docs-form" style={{ marginTop: 0 }}>
            <div className="docs-pending-list">
              {nonApprovedDocuments.map((doc) => (
                <div key={doc.id} className="docs-pending-item">
                  <span>{doc.tipo_documento}</span>
                  <span>{doc.status}</span>
                </div>
              ))}
            </div>

            <p className="docs-form-note">
              Os documentos já aprovados continuarão disponíveis em Por cliente.
            </p>

            <div className="docs-form-actions">
              <button type="button" className="docs-btn" onClick={onClose}>
                Aguardar regularização
              </button>
              <button
                type="button"
                className="docs-btn docs-btn-primary"
                onClick={() => {
                  onForceComplete();
                  onClose();
                }}
              >
                Concluir mesmo assim
              </button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

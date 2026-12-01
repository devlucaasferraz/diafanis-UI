import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  IoCloseOutline,
  IoCopyOutline,
  IoLogoWhatsapp,
} from 'react-icons/io5';
import { buildWhatsAppUrl, getInitials } from './utils';

interface WhatsAppRedirectOverlayProps {
  open: boolean;
  clientName: string;
  clientPhone: string;
  lawyerName: string;
  officeName: string;
  message: string;
  onClose: () => void;
}

export function WhatsAppRedirectOverlay({
  open,
  clientName,
  clientPhone,
  lawyerName,
  officeName,
  message,
  onClose,
}: WhatsAppRedirectOverlayProps) {
  const [ready, setReady] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const hasPhone = Boolean((clientPhone || '').replace(/\D/g, ''));
  const whatsappUrl = hasPhone ? buildWhatsAppUrl(clientPhone, message) : '';

  useEffect(() => {
    if (!open) {
      setReady(false);
      setCopyStatus('');
      return;
    }

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduced ? 120 : 1600;

    const timer = window.setTimeout(() => {
      setReady(true);
      if (whatsappUrl) {
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [open, whatsappUrl]);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyStatus('Mensagem copiada.');
    } catch {
      setCopyStatus('Não foi possível copiar automaticamente.');
    }
  }

  const lawyerLabel = lawyerName
    ? /^dra?\.?\s/i.test(lawyerName)
      ? lawyerName
      : `Dr. ${lawyerName}`
    : 'Equipe Diafanís';

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="docs-redirect-overlay" />
        <DialogPrimitive.Content
          aria-describedby="whatsapp-redirect-desc"
          className="prisma-theme docs-redirect-dialog"
        >
          <DialogPrimitive.Close asChild>
            <button
              type="button"
              className="docs-icon-btn docs-redirect-close"
              aria-label="Fechar redirecionamento"
            >
              <IoCloseOutline size={20} aria-hidden="true" />
            </button>
          </DialogPrimitive.Close>

          <span className="docs-redirect-mark" aria-hidden="true">
            <IoLogoWhatsapp size={32} />
          </span>

          <DialogPrimitive.Title asChild>
            <h2>Abrindo o WhatsApp</h2>
          </DialogPrimitive.Title>

          <DialogPrimitive.Description
            id="whatsapp-redirect-desc"
            className="docs-redirect-subtitle"
          >
            Continuando o atendimento de {clientName}.
          </DialogPrimitive.Description>

          <div className="docs-redirect-lawyer">
            <span className="docs-avatar" aria-hidden="true">
              {getInitials(lawyerName || officeName || 'Diafanís')}
            </span>
            <span>
              {lawyerLabel}
              {officeName ? ` · ${officeName}` : ''}
            </span>
          </div>

          <p className="docs-redirect-message">{message}</p>

          <div className="docs-redirect-line-track" aria-hidden="true">
            <span className="docs-redirect-line" />
          </div>

          {copyStatus && (
            <p
              role="status"
              className="docs-inline-notice"
              style={{ justifyContent: 'center', padding: '12px 0 0' }}
            >
              {copyStatus}
            </p>
          )}

          {!hasPhone && (
            <p className="docs-form-error" style={{ marginTop: 12 }}>
              Cliente sem WhatsApp cadastrado. Copie a mensagem para continuar.
            </p>
          )}

          <div className="docs-redirect-actions">
            {hasPhone && (
              <a
                className="docs-btn docs-btn-whatsapp"
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IoLogoWhatsapp size={17} aria-hidden="true" />
                {ready ? 'Abrir WhatsApp Web' : 'Abrir agora'}
              </a>
            )}
            <button
              type="button"
              className="docs-btn"
              onClick={() => void copyMessage()}
            >
              <IoCopyOutline size={16} aria-hidden="true" />
              Copiar mensagem
            </button>
            <button
              type="button"
              className="docs-btn docs-btn-ghost"
              onClick={onClose}
            >
              Voltar
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

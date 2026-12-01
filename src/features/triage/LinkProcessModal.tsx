import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { IoCheckmarkOutline, IoCloseOutline } from 'react-icons/io5';
import type { Processo } from './types';

interface LinkProcessModalProps {
  isOpen: boolean;
  clientName: string;
  processes: Processo[];
  onClose: () => void;
  onLinkProcess: (
    processo: Processo,
    isCustom?: boolean
  ) => void | Promise<void>;
}

export const LinkProcessModal: React.FC<LinkProcessModalProps> = ({
  isOpen,
  clientName,
  processes,
  onClose,
  onLinkProcess,
}) => {
  const [selectedProcessId, setSelectedProcessId] = React.useState<string>(
    processes[0]?.id || ''
  );
  const [customMode, setCustomMode] = React.useState(processes.length === 0);
  const [customCnj, setCustomCnj] = React.useState('');
  const [customVara, setCustomVara] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!isOpen) return;
    setSelectedProcessId(processes[0]?.id || '');
    setCustomMode(processes.length === 0);
    setCustomCnj('');
    setCustomVara('');
    setError('');
    setIsSubmitting(false);
  }, [isOpen, processes]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (customMode) {
      if (!customCnj.trim() || !customVara.trim()) {
        setError('Informe o número CNJ e a vara do processo.');
        return;
      }
      setIsSubmitting(true);
      try {
        await onLinkProcess(
          { id: '', numero_cnj: customCnj.trim(), vara: customVara.trim() },
          true
        );
        onClose();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível vincular o processo.'
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const found = processes.find((p) => p.id === selectedProcessId);
    if (!found) {
      setError('Selecione um processo da lista.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onLinkProcess(found, false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível vincular o processo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="docs-dialog-overlay" />
        <DialogPrimitive.Content
          aria-describedby="link-process-desc"
          className="prisma-theme docs-dialog"
        >
          <div className="docs-dialog-header">
            <div>
              <DialogPrimitive.Title asChild>
                <h2>Vincular processo</h2>
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                id="link-process-desc"
                className="docs-dialog-desc"
              >
                Associe a coleta de {clientName} a um processo do escritório.
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <button type="button" className="docs-icon-btn" aria-label="Fechar">
                <IoCloseOutline size={20} aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <form onSubmit={handleConfirm} className="docs-form" style={{ marginTop: 0 }}>
            {!customMode ? (
              <div className="docs-process-list">
                {processes.map((proc) => {
                  const selected = proc.id === selectedProcessId;
                  return (
                    <button
                      key={proc.id}
                      type="button"
                      className="docs-process-option"
                      aria-pressed={selected}
                      onClick={() => setSelectedProcessId(proc.id)}
                    >
                      <div>
                        <strong>{proc.numero_cnj}</strong>
                        <small>
                          {proc.vara}
                          {proc.comarca ? ` · ${proc.comarca}` : ''}
                        </small>
                      </div>
                      {selected && (
                        <IoCheckmarkOutline
                          size={18}
                          style={{ color: '#a9d4bd' }}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="docs-field">
                  <label htmlFor="custom-cnj-input">Número CNJ</label>
                  <input
                    id="custom-cnj-input"
                    type="text"
                    value={customCnj}
                    onChange={(e) => setCustomCnj(e.target.value)}
                    placeholder="0000000-00.2026.4.04.7100"
                  />
                </div>
                <div className="docs-field">
                  <label htmlFor="custom-vara-input">Vara / Comarca</label>
                  <input
                    id="custom-vara-input"
                    type="text"
                    value={customVara}
                    onChange={(e) => setCustomVara(e.target.value)}
                    placeholder="Ex: 1ª Vara Cível de Petrolina"
                  />
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="docs-form-error">
                {error}
              </p>
            )}

            <div
              className="docs-form-actions"
              style={{ justifyContent: 'space-between' }}
            >
              {processes.length > 0 ? (
                <button
                  type="button"
                  className="docs-inline-link"
                  onClick={() => setCustomMode((prev) => !prev)}
                >
                  {customMode
                    ? 'Escolher processo existente'
                    : 'Informar novo CNJ'}
                </button>
              ) : (
                <span />
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="docs-btn"
                  disabled={isSubmitting}
                  onClick={onClose}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="docs-btn docs-btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Vinculando…' : 'Vincular processo'}
                </button>
              </div>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

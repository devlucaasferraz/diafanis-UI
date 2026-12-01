import * as React from 'react';
import { IoAddOutline, IoCloseOutline } from 'react-icons/io5';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/features/ui/sheet';
import type { Cliente, LegalPackageId, Processo } from './types';
import { formatPhoneBR, legalPackages } from './utils';

export interface NewTriageSessionPayload {
  cliente: Cliente;
  isNewClient?: boolean;
  processo: Processo | null;
  area_motivo: string;
  documentosSolicitados: string[];
  dispararWhatsAppImediatamente: boolean;
}

interface NewTriageModalProps {
  isOpen: boolean;
  clients: Cliente[];
  processes: Processo[];
  initialClientId?: string;
  onClose: () => void;
  onCreateSession: (payload: NewTriageSessionPayload) => void | Promise<void>;
}

export const NewTriageModal: React.FC<NewTriageModalProps> = ({
  isOpen,
  clients,
  processes,
  initialClientId,
  onClose,
  onCreateSession,
}) => {
  const [clientMode, setClientMode] = React.useState<'existing' | 'new'>(
    clients.length > 0 ? 'existing' : 'new'
  );
  const [clientSearch, setClientSearch] = React.useState('');
  const [selectedClientId, setSelectedClientId] = React.useState<string>(
    initialClientId || clients[0]?.id || ''
  );

  const [newClientName, setNewClientName] = React.useState('');
  const [newClientPhone, setNewClientPhone] = React.useState('');
  const [newClientCpf, setNewClientCpf] = React.useState('');
  const [selectedProcessId, setSelectedProcessId] = React.useState('none');
  const [selectedPackageId, setSelectedPackageId] =
    React.useState<LegalPackageId>('aposentadoria');
  const [checklistItems, setChecklistItems] = React.useState<string[]>(
    legalPackages[0].documentos_padrao
  );
  const [newDocItemInput, setNewDocItemInput] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!isOpen) return;
    const hasInitial = Boolean(
      initialClientId && clients.some((c) => c.id === initialClientId)
    );
    setClientMode(clients.length > 0 ? 'existing' : 'new');
    setClientSearch('');
    setSelectedClientId(hasInitial ? initialClientId! : clients[0]?.id || '');
    setNewClientName('');
    setNewClientPhone('');
    setNewClientCpf('');
    setSelectedProcessId('none');
    setSelectedPackageId('aposentadoria');
    setChecklistItems([...legalPackages[0].documentos_padrao]);
    setNewDocItemInput('');
    setIsSubmitting(false);
    setError('');
  }, [isOpen, clients, initialClientId]);

  const handlePackageChange = (pkgId: LegalPackageId) => {
    setSelectedPackageId(pkgId);
    const pkg = legalPackages.find((p) => p.id === pkgId);
    if (pkg) setChecklistItems([...pkg.documentos_padrao]);
  };

  const handleAddChecklistItem = () => {
    const trimmed = newDocItemInput.trim();
    if (!trimmed) return;
    if (!checklistItems.includes(trimmed)) {
      setChecklistItems((prev) => [...prev, trimmed]);
    }
    setNewDocItemInput('');
  };

  const handleRemoveChecklistItem = (itemToRemove: string) => {
    setChecklistItems((prev) => prev.filter((item) => item !== itemToRemove));
  };

  const filteredClients = React.useMemo(() => {
    if (!clientSearch.trim()) return clients;
    const q = clientSearch.toLowerCase().trim();
    return clients.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        c.cpf.toLowerCase().includes(q) ||
        c.telefone.includes(q)
    );
  }, [clientSearch, clients]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let finalClient: Cliente;
    let isNewClient = false;

    if (clientMode === 'existing') {
      const found = clients.find((c) => c.id === selectedClientId);
      if (!found) {
        setError('Selecione um cliente válido na lista.');
        return;
      }
      finalClient = found;
    } else {
      if (!newClientName.trim() || !newClientPhone.trim()) {
        setError('Informe o nome e o telefone WhatsApp do cliente.');
        return;
      }
      isNewClient = true;
      finalClient = {
        id: '',
        nome: newClientName.trim(),
        telefone: newClientPhone.trim(),
        cpf: newClientCpf.trim(),
      };
    }

    if (checklistItems.length === 0) {
      setError('Adicione pelo menos um documento ao checklist da coleta.');
      return;
    }

    const selectedPkg =
      legalPackages.find((p) => p.id === selectedPackageId) || legalPackages[0];
    const linkedProcess =
      selectedProcessId === 'none'
        ? null
        : processes.find((p) => p.id === selectedProcessId) || null;

    setIsSubmitting(true);
    try {
      await onCreateSession({
        cliente: finalClient,
        isNewClient,
        processo: linkedProcess,
        area_motivo: selectedPkg.area_motivo,
        documentosSolicitados: checklistItems,
        dispararWhatsAppImediatamente: false,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar a coleta.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <SheetContent className="prisma-theme docs-drawer">
        <SheetTitle>Nova coleta</SheetTitle>
        <SheetDescription className="docs-dialog-desc">
          Defina o cliente e o checklist de documentos solicitados.
        </SheetDescription>

        <form onSubmit={handleSubmit} className="docs-form">
          <div className="docs-field">
            <div className="docs-mode-switch" role="group" aria-label="Origem do cliente">
              <button
                type="button"
                disabled={clients.length === 0}
                aria-pressed={clientMode === 'existing'}
                onClick={() => setClientMode('existing')}
              >
                Cliente cadastrado
              </button>
              <button
                type="button"
                aria-pressed={clientMode === 'new'}
                onClick={() => setClientMode('new')}
              >
                Novo contato
              </button>
            </div>

            {clientMode === 'existing' ? (
              <>
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Filtrar cliente por nome, CPF ou telefone"
                  aria-label="Filtrar cliente"
                />
                <select
                  aria-label="Selecionar cliente"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                >
                  {filteredClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} — {formatPhoneBR(c.telefone)}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="Nome completo"
                  aria-label="Nome completo do cliente"
                />
                <input
                  type="text"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                  placeholder="WhatsApp com DDD"
                  aria-label="Telefone WhatsApp"
                />
                <input
                  type="text"
                  value={newClientCpf}
                  onChange={(e) => setNewClientCpf(e.target.value)}
                  placeholder="CPF (opcional)"
                  aria-label="CPF do cliente"
                />
              </>
            )}
          </div>

          <div className="docs-field">
            <label htmlFor="triage-process-select">Processo (opcional)</label>
            <select
              id="triage-process-select"
              value={selectedProcessId}
              onChange={(e) => setSelectedProcessId(e.target.value)}
            >
              <option value="none">Pré-processual (sem processo vinculado)</option>
              {processes.map((proc) => (
                <option key={proc.id} value={proc.id}>
                  {proc.numero_cnj} — {proc.vara}
                </option>
              ))}
            </select>
          </div>

          <div className="docs-field">
            <label htmlFor="triage-package-select">Pacote jurídico</label>
            <select
              id="triage-package-select"
              value={selectedPackageId}
              onChange={(e) =>
                handlePackageChange(e.target.value as LegalPackageId)
              }
            >
              {legalPackages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="docs-field">
            <span className="docs-field-label">
              Documentos solicitados ({checklistItems.length})
            </span>
            <div className="docs-checklist-items">
              {checklistItems.map((item) => (
                <span key={item} className="docs-checklist-chip">
                  <span>{item}</span>
                  <button
                    type="button"
                    aria-label={`Remover ${item}`}
                    onClick={() => handleRemoveChecklistItem(item)}
                  >
                    <IoCloseOutline size={15} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <div className="docs-checklist-add">
              <input
                type="text"
                value={newDocItemInput}
                onChange={(e) => setNewDocItemInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddChecklistItem();
                  }
                }}
                placeholder="Adicionar documento extra"
                aria-label="Adicionar documento extra ao pacote"
              />
              <button
                type="button"
                className="docs-btn docs-btn-sm"
                onClick={handleAddChecklistItem}
              >
                <IoAddOutline size={16} aria-hidden="true" />
                Adicionar
              </button>
            </div>
          </div>

          <label className="docs-filter-check">
            <input type="checkbox" checked={false} disabled readOnly />
            <span className="docs-form-note">
              Envio automático pelo WhatsApp indisponível. A coleta será criada
              sem disparo automático.
            </span>
          </label>

          {error && (
            <p role="alert" className="docs-form-error">
              {error}
            </p>
          )}

          <div className="docs-form-actions">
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
              {isSubmitting ? 'Criando…' : 'Iniciar coleta'}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};

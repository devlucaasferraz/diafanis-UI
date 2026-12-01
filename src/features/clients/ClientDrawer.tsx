import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { IoBusinessOutline, IoPersonOutline, IoIdCardOutline, IoCallOutline, IoLocationOutline, IoCalendarOutline, IoPencilOutline, IoChatbubblesOutline, IoFolderOutline } from 'react-icons/io5';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/features/ui/sheet';
import { ClientDocumentsArchive } from './ClientDocumentsArchive';
import { ClientForm } from './ClientForm';
import { displayClientPhone, displayDocument, displayRegistrationDate } from './utils';
import type { ClientRecord } from './types';

export type ClientDrawerState = { mode: 'create' } | { mode: 'overview' | 'edit' | 'documents'; id: string };

export function ClientDrawer({ view, client, onClose, onEdit, onSaved, onReturnFocus, onDocuments, onOverview }: {
  onDocuments: () => void; onOverview: () => void; onReturnFocus: () => void; view: ClientDrawerState | null; client?: ClientRecord; onClose: () => void; onEdit: () => void; onSaved: (client: ClientRecord) => void;
}) {
  const [busy, setBusy] = useState(false);
  const documentsButtonRef = useRef<HTMLButtonElement>(null);
  const previousMode = useRef(view?.mode);
  useEffect(() => {
    if (previousMode.current === 'documents' && view?.mode === 'overview') documentsButtonRef.current?.focus();
    previousMode.current = view?.mode;
  }, [view?.mode]);
  const type = client?.personType ?? 'PF';
  const address = client?.address;
  const addressLines = address ? [
    [address.logradouro, address.numero, address.complemento].filter(Boolean).join(', '),
    [address.bairro, address.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')].filter(Boolean).join(' · '),
    [address.cidade, address.estado].filter(Boolean).join(' · '),
  ].filter(Boolean) : [];
  const Icon = type === 'PJ' ? IoBusinessOutline : IoPersonOutline;
  return <Sheet open={Boolean(view)} onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <SheetContent className="prisma-theme client-drawer" data-busy={busy} onCloseAutoFocus={event => { event.preventDefault(); onReturnFocus(); }} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}>
      <SheetDescription className="sr-only">Dados do cliente do escritório</SheetDescription>
      {(view?.mode === 'overview' || view?.mode === 'documents') && client ? <>
        <header className="client-overview-heading"><span className="client-overview-icon"><Icon size={24} aria-hidden="true" /></span><div><SheetTitle>{client.fullName}</SheetTitle><p>{type === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física'}</p></div></header>
        {view.mode === 'documents' ? <ClientDocumentsArchive key={client.id} client={client} onBack={onOverview} onBusyChange={setBusy} /> : <>
        <dl className="client-overview-data">
          <div><dt><IoIdCardOutline aria-hidden="true" />{type === 'PJ' ? 'CNPJ' : 'CPF'}</dt><dd>{displayDocument(type === 'PJ' ? client.cnpj : client.cpf, type)}</dd></div>
          <div><dt><IoCallOutline aria-hidden="true" />Telefone de contato</dt><dd>{client.phone ? <a href={`tel:${client.phone.replace(/\D/g, '')}`}>{displayClientPhone(client.phone)}</a> : 'Não informado'}</dd></div>
          <div className="client-overview-wide"><dt><IoLocationOutline aria-hidden="true" />Endereço</dt><dd>{addressLines.length ? addressLines.map((line, index) => <span className="client-address-line" key={index}>{line}</span>) : 'Não informado'}</dd></div>
          <div><dt><IoCalendarOutline aria-hidden="true" />Cliente desde</dt><dd>{displayRegistrationDate(client.createdAt)}</dd></div>
          <div><dt><IoCalendarOutline aria-hidden="true" />Última atualização</dt><dd>{displayRegistrationDate(client.updatedAt)}</dd></div>
        </dl>
        <div className="client-drawer-actions client-overview-actions"><button className="clients-button" type="button" onClick={onEdit}><IoPencilOutline aria-hidden="true" />Editar cadastro</button><Link className="clients-button clients-new" to="/messages" search={{ clientId: client.id }}><IoChatbubblesOutline aria-hidden="true" />Preparar mensagem</Link><button ref={documentsButtonRef} className="clients-button client-overview-full" type="button" onClick={onDocuments}><IoFolderOutline aria-hidden="true" />Documentos</button></div>
        </>}
      </> : <>
        <SheetTitle>{view?.mode === 'create' ? 'Novo cliente' : 'Editar cliente'}</SheetTitle>
        {view && <ClientForm key={view.mode === 'create' ? 'create' : view.id} client={view.mode === 'create' ? undefined : client} onSaved={onSaved} onCancel={onClose} onBusyChange={setBusy} />}
      </>}
    </SheetContent>
  </Sheet>;
}

import { Link } from '@tanstack/react-router';
import { IoBusinessOutline, IoPersonOutline, IoCallOutline, IoLocationOutline, IoEllipsisHorizontal, IoEyeOutline, IoPencilOutline, IoChatbubblesOutline, IoFolderOutline } from 'react-icons/io5';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/features/ui/dropdown-menu';
import { displayClientPhone, displayDocument } from './utils';
import type { ClientRecord } from './types';

export function ClientTable({ clients, onOpen, onEdit, onDocuments }: { clients: ClientRecord[]; onOpen: (client: ClientRecord) => void; onEdit: (client: ClientRecord) => void; onDocuments: (client: ClientRecord) => void }) {
  return <div className="client-table-wrap"><table className="client-table">
    <caption className="sr-only">Clientes do escritório</caption>
    <thead><tr><th scope="col">Cliente</th><th scope="col" className="client-desktop">CPF / CNPJ</th><th scope="col">Contato</th><th scope="col" className="client-desktop">Localidade</th><th scope="col" className="client-row-action"><span className="sr-only">Ações</span></th></tr></thead>
    <tbody>{clients.map(client => {
      const type = client.personType ?? 'PF';
      const Icon = type === 'PJ' ? IoBusinessOutline : IoPersonOutline;
      const document = displayDocument(type === 'PJ' ? client.cnpj : client.cpf, type);
      const location = [client.address?.cidade, client.address?.estado].filter(Boolean).join(' · ');
      return <tr key={client.id} onClick={() => onOpen(client)}>
        <td><button id={`client-open-${client.id}`} className="client-identity" aria-label={`Ver cadastro de ${client.fullName}`} onClick={event => { event.stopPropagation(); onOpen(client); }}>
          <span className="client-entity-icon"><Icon size={18} aria-hidden="true" /></span>
          <span><strong>{client.fullName}</strong><small>{type === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física'}</small><small className="client-mobile-document">{document}</small></span>
        </button></td>
        <td className="client-desktop"><span className="client-document">{document}</span><small className="client-cell-note">{type === 'PJ' ? 'CNPJ' : 'CPF'}</small></td>
        <td><span className="client-contact"><IoCallOutline aria-hidden="true" />{client.phone ? <a href={`tel:${client.phone.replace(/\D/g, '')}`} onClick={event => event.stopPropagation()}>{displayClientPhone(client.phone)}</a> : <span>Não informado</span>}</span><small className="client-mobile-location">{location || 'Localidade não informada'}</small></td>
        <td className="client-desktop"><span className="client-location"><IoLocationOutline aria-hidden="true" /><span>{client.address?.cidade || 'Não informada'}{client.address?.estado && <small className="client-cell-note">{client.address?.estado}</small>}</span></span></td>
        <td className="client-row-action" onClick={event => event.stopPropagation()}><DropdownMenu>
          <DropdownMenuTrigger asChild><button className="client-icon-button" type="button" aria-label={`Ações de ${client.fullName}`}><IoEllipsisHorizontal size={19} aria-hidden="true" /></button></DropdownMenuTrigger>
          <DropdownMenuContent className="prisma-theme" align="end">
            <DropdownMenuItem onSelect={() => onOpen(client)}><IoEyeOutline className="mr-2" size={16} aria-hidden="true" />Ver cliente</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onEdit(client)}><IoPencilOutline className="mr-2" size={16} aria-hidden="true" />Editar cadastro</DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/messages" search={{ clientId: client.id }}><IoChatbubblesOutline className="mr-2" size={16} aria-hidden="true" />Preparar mensagem</Link></DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDocuments(client)}><IoFolderOutline className="mr-2" size={16} aria-hidden="true" />Documentos</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu></td>
      </tr>;
    })}</tbody>
  </table></div>;
}

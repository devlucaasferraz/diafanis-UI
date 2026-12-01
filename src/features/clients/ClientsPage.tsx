import { useEffect, useRef, useState } from 'react';
import { IoAddOutline, IoBusinessOutline, IoPersonOutline, IoPeopleOutline, IoSearchOutline, IoOptionsOutline, IoChevronBackOutline, IoChevronForwardOutline } from 'react-icons/io5';
import { Popover, PopoverContent, PopoverTrigger } from '@/features/ui/popover';
import { PageHeader } from '@/features/ui/page-header';
import { fetchClients } from './api';
import type { ClientRecord, PersonType } from './types';
import { ClientDrawer, type ClientDrawerState } from './ClientDrawer';
import { ClientTable } from './ClientTable';
import { normalizeSearch } from './utils';
import { stateName } from './locations';
import './clients.css';

const PAGE_SIZE = 10;
const cityKey = (client: ClientRecord) => client.address?.cidade ? `${normalizeSearch(client.address?.cidade)}|${client.address?.estado ?? ''}` : '__missing';

export function ClientsPage() {
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const newButtonRef = useRef<HTMLButtonElement>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState('');
  const [personType, setPersonType] = useState<PersonType | 'all'>('all');
  const [state, setState] = useState('all');
  const [city, setCity] = useState('all');
  const [page, setPage] = useState(0);
  const [drawer, setDrawer] = useState<ClientDrawerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetchClients(controller.signal).then(data => {
      if (!controller.signal.aborted) setClients(data);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os clientes.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => setPage(0), [search, personType, state, city]);

  function openDrawer(view: ClientDrawerState) {
    returnFocusRef.current = view.mode === 'create' ? newButtonRef.current : document.getElementById(`client-open-${view.id}`);
    setDrawer(view);
  }

  function handleSaved(client: ClientRecord) {
    const created = drawer?.mode === 'create';
    setClients(current => [...current.filter(item => item.id !== client.id), client]);
    setNotice(created ? 'Cliente cadastrado.' : 'Cadastro atualizado.');
    setDrawer(null);
    if (created) { setSearch(''); setPersonType('all'); setState('all'); setCity('all'); setPage(0); }
    setAttempt(value => value + 1);
  }

  const states = [...new Set(clients.map(client => client.address?.estado).filter((uf): uf is string => Boolean(uf)))].sort();
  const cityOptions = [...new Map(clients.filter(client => client.address?.cidade && (state === 'all' || client.address?.estado === state)).map(client => [cityKey(client), { key: cityKey(client), label: `${client.address?.cidade}${state === 'all' && client.address?.estado ? ` · ${client.address?.estado}` : ''}` }])).values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  const term = normalizeSearch(search);
  const documentTerm = search.replace(/[.\/\-\s]/g, '').toUpperCase();
  const visible = clients.filter(client =>
    (!term || normalizeSearch(client.fullName).includes(term) || Boolean(documentTerm && client.cnpj?.includes(documentTerm))) &&
    (personType === 'all' || (client.personType ?? 'PF') === personType) &&
    (state === 'all' || (state === '__missing' ? !client.address?.estado : client.address?.estado === state)) &&
    (city === 'all' || cityKey(client) === city),
  ).sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(visible.length / PAGE_SIZE) - 1));
  const pageClients = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const activeClient = drawer && drawer.mode !== 'create' ? clients.find(client => client.id === drawer.id) : undefined;

  return <section className="feature-page client-registry">
    <PageHeader title="Clientes" icon={IoPeopleOutline} actions={<button ref={newButtonRef} className="clients-button clients-new" type="button" onClick={() => openDrawer({ mode: 'create' })}><IoAddOutline size={18} aria-hidden="true" />Novo cliente</button>} />
    <div className="client-toolbar">
      <label className="client-registry-search"><IoSearchOutline size={17} aria-hidden="true" /><input aria-label="Buscar clientes" placeholder="Buscar nome ou CNPJ" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <Popover>
        <PopoverTrigger asChild><button className="client-filter-trigger" type="button"><IoOptionsOutline size={17} aria-hidden="true" />Filtros{(personType !== 'all' || state !== 'all' || city !== 'all') && <span>{[personType !== 'all', state !== 'all', city !== 'all'].filter(Boolean).length}</span>}</button></PopoverTrigger>
        <PopoverContent className="prisma-theme client-filter-panel" align="end" aria-label="Filtros de clientes">
          <div className="client-type-tabs" role="group" aria-label="Filtrar por tipo de pessoa">{([
            ['all', 'Todos', IoPeopleOutline], ['PF', 'Pessoa física', IoPersonOutline], ['PJ', 'Pessoa jurídica', IoBusinessOutline],
          ] as const).map(([value, label, Icon]) => <button key={value} type="button" aria-pressed={personType === value} onClick={() => setPersonType(value)}><Icon size={16} aria-hidden="true" />{label}<span>{clients.filter(client => value === 'all' || (client.personType ?? 'PF') === value).length}</span></button>)}</div>
          <label>Estado<select aria-label="Filtrar por estado" value={state} onChange={event => { setState(event.target.value); setCity('all'); }}><option value="all">Todos os estados</option>{states.map(uf => <option key={uf} value={uf}>{stateName(uf)}</option>)}{clients.some(client => !client.address?.estado) && <option value="__missing">Estado não informado</option>}</select></label>
          <label>Cidade<select aria-label="Filtrar por cidade" value={city} onChange={event => setCity(event.target.value)}><option value="all">Todas as cidades</option>{cityOptions.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}{clients.some(client => !client.address?.cidade && (state === 'all' || (state === '__missing' ? !client.address?.estado : client.address?.estado === state))) && <option value="__missing">Cidade não informada</option>}</select></label>
          <button className="client-clear-filters" type="button" disabled={personType === 'all' && state === 'all' && city === 'all'} onClick={() => { setPersonType('all'); setState('all'); setCity('all'); }}>Limpar filtros</button>
        </PopoverContent>
      </Popover>
    </div>
    {notice && <p className="client-registry-notice" role="status">{notice}</p>}
    {loading ? <p className="client-registry-state" role="status">Carregando clientes…</p> : error ? <div className="client-registry-state" role="alert"><p>{error}</p><button className="clients-button" type="button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></div> : !visible.length ? <p className="client-registry-state">{clients.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}</p> : <>
      <ClientTable clients={pageClients} onOpen={client => openDrawer({ mode: 'overview', id: client.id })} onEdit={client => openDrawer({ mode: 'edit', id: client.id })} onDocuments={client => openDrawer({ mode: 'documents', id: client.id })} />
      <footer className="client-pagination"><span>{visible.length > PAGE_SIZE ? `${currentPage * PAGE_SIZE + 1}–${Math.min((currentPage + 1) * PAGE_SIZE, visible.length)} de ${visible.length}` : `${visible.length} ${visible.length === 1 ? 'cliente' : 'clientes'}`}</span>{visible.length > PAGE_SIZE && <div><button className="client-icon-button" type="button" aria-label="Página anterior" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><IoChevronBackOutline aria-hidden="true" /></button><button className="client-icon-button" type="button" aria-label="Próxima página" disabled={(currentPage + 1) * PAGE_SIZE >= visible.length} onClick={() => setPage(currentPage + 1)}><IoChevronForwardOutline aria-hidden="true" /></button></div>}</footer>
    </>}
    <ClientDrawer onDocuments={() => { if (activeClient) setDrawer({ mode: 'documents', id: activeClient.id }); }} onOverview={() => { if (activeClient) setDrawer({ mode: 'overview', id: activeClient.id }); }} onReturnFocus={() => (returnFocusRef.current?.isConnected ? returnFocusRef.current : newButtonRef.current)?.focus()} view={drawer} client={activeClient} onClose={() => setDrawer(null)} onEdit={() => { if (activeClient) setDrawer({ mode: 'edit', id: activeClient.id }); }} onSaved={handleSaved} />
  </section>;
}

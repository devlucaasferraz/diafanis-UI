import { useEffect, useRef, useState } from 'react';
import {
  IoChatbubblesOutline, IoGiftOutline, IoSearchOutline, IoLogoWhatsapp,
  IoCopyOutline, IoPersonOutline, IoArrowBackOutline,
} from 'react-icons/io5';
import { Bot } from 'lucide-react';
import { PageHeader } from '@/features/ui/page-header';
import { displayClientPhone } from '@/features/clients/utils';
import { fetchClients } from '@/features/clients/api';
import { isBirthdayToday, messagePresets, presetMessage, relationshipWhatsAppUrl, type PresetId } from './relationship';
import type { ClientRecipient } from './types';
import './clients.css';

type Draft = { text: string; preset: PresetId | null };

export function RelationshipPage({ initialClientId }: { initialClientId?: string }) {
  const [clients, setClients] = useState<ClientRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialClientId ?? null);
  const [detailOpen, setDetailOpen] = useState(Boolean(initialClientId));
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [copyStatus, setCopyStatus] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchClients(controller.signal).then(data => {
      if (!controller.signal.aborted) setClients([...data].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR')));
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os clientes.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  // No celular, escolher um cliente abre sua mensagem, sem exigir rolar a lista.
  useEffect(() => {
    if (!selectedId || !window.matchMedia('(max-width: 760px)').matches) return;
    if (detailOpen) headingRef.current?.focus();
    else searchRef.current?.focus();
  }, [selectedId, detailOpen, loading]);

  const selected = clients.find(client => client.id === selectedId);
  const draft = selected ? drafts[selected.id] : undefined;
  const text = draft?.text ?? '';
  const whatsappUrl = selected ? relationshipWhatsAppUrl(selected.phone, text) : null;
  const filtered = clients.filter(client => `${client.fullName} ${client.phone ?? ''}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR').trim()));
  const suggestions = search.trim() ? [] : filtered.filter(client => isBirthdayToday(client));
  const suggestionIds = new Set(suggestions.map(client => client.id));
  const directory = filtered.filter(client => !suggestionIds.has(client.id));

  function selectClient(client: ClientRecipient, birthday = false) {
    setSelectedId(client.id);
    setDetailOpen(true);
    setCopyStatus('');
    setDrafts(current => current[client.id] ? current : {
      ...current, [client.id]: { preset: birthday ? 'birthday' : null, text: birthday ? presetMessage('birthday', client.name) : '' },
    });
  }

  function updateDraft(next: Draft) {
    if (!selected) return;
    setDrafts(current => ({ ...current, [selected.id]: next }));
    setCopyStatus('');
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Mensagem copiada.');
    } catch {
      setCopyStatus('Não foi possível copiar. Selecione e copie o texto da mensagem.');
    }
  }

  function clientButton(client: ClientRecipient, birthday = false) {
    const Icon = birthday ? IoGiftOutline : IoPersonOutline;
    return (
      <button key={client.id} type="button" className={`clients-person${selectedId === client.id ? ' is-selected' : ''}`} aria-pressed={selectedId === client.id} onClick={() => selectClient(client, birthday)}>
        <Icon size={20} aria-hidden="true" />
        <span><strong>{client.fullName}</strong><small>{birthday ? 'Aniversário hoje' : client.phone ? displayClientPhone(client.phone) : 'WhatsApp não cadastrado'}</small></span>
      </button>
    );
  }

  return (
    <main className="feature-page clients-page" data-detail-open={detailOpen && Boolean(selected)}>
      <PageHeader title="Relacionamento" icon={IoChatbubblesOutline} />
      {initialClientId && !loading && !error && !selected && <p className="clients-warning" role="alert">Cliente não encontrado. Selecione outro cliente na lista.</p>}
      <div className="clients-workspace">
        <aside className="clients-sidebar" aria-label="Clientes e sugestões">
          <label className="clients-search">
            <IoSearchOutline size={18} aria-hidden="true" />
            <input ref={searchRef} aria-label="Buscar clientes" placeholder="Buscar cliente" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
          <div className="clients-list">
            {loading ? <p className="clients-state" role="status">Carregando clientes…</p> : error ? (
              <div className="clients-state" role="alert"><p>{error}</p><button type="button" className="clients-button" onClick={() => setAttempt(value => value + 1)}>Tentar novamente</button></div>
            ) : <>
              {suggestions.length > 0 && (
                <section className="clients-suggestions" aria-labelledby="suggestions-title">
                  <h2 id="suggestions-title">Sugestões de hoje</h2>
                  {suggestions.map(client => clientButton(client, true))}
                  <button className="clients-button clients-daily-dispatch" type="button" disabled title="Envio automático indisponível"><Bot size={18} strokeWidth={1.5} aria-hidden="true" />Enviar sugestões do dia</button>
                </section>
              )}
              <section className="clients-directory" aria-label="Clientes">
                {suggestions.length > 0 && directory.length > 0 && <h2>Clientes frequentes</h2>}
                {directory.map(client => clientButton(client))}
                {!filtered.length && <p className="clients-state">{clients.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}</p>}
              </section>
            </>}
          </div>
        </aside>
        <section className="clients-detail" aria-label="Preparar mensagem">
          {!selected ? (
            <div className="clients-empty"><IoChatbubblesOutline size={40} aria-hidden="true" /><h2>Selecione um cliente</h2></div>
          ) : <>
            <button className="clients-back" type="button" onClick={() => setDetailOpen(false)}><IoArrowBackOutline aria-hidden="true" />Voltar</button>
            <header className="clients-detail-header">
              <span className="clients-avatar" aria-hidden="true">{selected.fullName.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('')}</span>
              <div><h2 ref={headingRef} tabIndex={-1}>{selected.fullName}</h2><p>{selected.phone ? displayClientPhone(selected.phone) : 'WhatsApp não cadastrado'}</p></div>
            </header>
            <div className="clients-composer">
              <div className="clients-presets" role="group" aria-label="Modelos de mensagem">
                {messagePresets.map(preset => <button key={preset.id} type="button" aria-pressed={draft?.preset === preset.id} onClick={() => updateDraft({ preset: preset.id, text: presetMessage(preset.id, selected.name) })}>{preset.label}</button>)}
              </div>
              <label className="sr-only" htmlFor="client-message">Personalizar mensagem</label>
              <textarea id="client-message" placeholder={`Escreva uma mensagem para ${selected.name}…`} value={text} onChange={event => updateDraft({ text: event.target.value, preset: null })} />
              {!relationshipWhatsAppUrl(selected.phone, 'mensagem') && <p className="clients-warning">WhatsApp sem número válido com DDD. Copie a mensagem para continuar.</p>}
              <div className="clients-actions">
                <button className="clients-button clients-copy" type="button" aria-label="Copiar mensagem" title="Copiar mensagem" disabled={!text.trim()} onClick={copyMessage}><IoCopyOutline size={18} aria-hidden="true" /></button>
                <button className="clients-button clients-bot" type="button" disabled title="Envio automático indisponível"><Bot size={18} strokeWidth={1.5} aria-hidden="true" />Enviar pelo bot</button>
                {whatsappUrl ? <a className="clients-button clients-primary" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><IoLogoWhatsapp size={18} aria-hidden="true" />Abrir no WhatsApp</a> : <button className="clients-button clients-primary" type="button" disabled><IoLogoWhatsapp size={18} aria-hidden="true" />Abrir no WhatsApp</button>}
              </div>
              {copyStatus && <p className="clients-copy-status" role="status">{copyStatus}</p>}
            </div>
          </>}
        </section>
      </div>
    </main>
  );
}

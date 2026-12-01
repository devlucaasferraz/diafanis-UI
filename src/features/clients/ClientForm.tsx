import { useState, type FormEvent } from 'react';
import { IoBusinessOutline, IoPersonOutline } from 'react-icons/io5';
import { ApiError } from '@/shared/api-client';
import { createClient, updateClient } from './api';
import { normalizeClientPhone } from './utils';
import { brazilStates } from './locations';
import type { ClientRecord, PersonType } from './types';

export function ClientForm({ client, onSaved, onCancel, onBusyChange }: {
  client?: ClientRecord; onSaved: (client: ClientRecord) => void; onCancel: () => void; onBusyChange: (busy: boolean) => void;
}) {
  const [personType, setPersonType] = useState<PersonType>(client?.personType ?? 'PF');
  const [name, setName] = useState(client?.fullName ?? '');
  const [phone, setPhone] = useState(client?.phone ?? '');
  const [cpf, setCpf] = useState(client?.cpf ?? '');
  const [cnpj, setCnpj] = useState(client?.cnpj ?? '');
  const [birthday, setBirthday] = useState(client?.birthDate ?? '');
  const [city, setCity] = useState(client?.address?.cidade ?? '');
  const [state, setState] = useState(client?.address?.estado ?? '');
  const [postalCode, setPostalCode] = useState(client?.address?.cep ?? '');
  const [street, setStreet] = useState(client?.address?.logradouro ?? '');
  const [number, setNumber] = useState(client?.address?.numero ?? '');
  const [complement, setComplement] = useState(client?.address?.complemento ?? '');
  const [district, setDistrict] = useState(client?.address?.bairro ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(new Date());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const document = personType === 'PF' ? cpf.replace(/\D/g, '') : cnpj.replace(/[.\/\-\s]/g, '').toUpperCase();
    if (!name.trim()) { setError('Informe o nome do cliente.'); return; }
    if (!normalizeClientPhone(phone)) { setError('Informe um telefone válido com DDD.'); return; }
    if (personType === 'PF' && cpf.trim() && document.length !== 11) { setError('O CPF deve conter 11 dígitos.'); return; }
    if (personType === 'PJ' && !/^[A-Z0-9]{12}\d{2}$/.test(document)) { setError('Informe um CNPJ válido com 14 posições.'); return; }
    if (personType === 'PF' && birthday && birthday > today) { setError('A data de nascimento não pode estar no futuro.'); return; }
    if (city.trim() && !state) { setError('Informe o estado da cidade.'); return; }
    const cep = postalCode.replace(/\D/g, '');
    if (postalCode.trim() && cep.length !== 8) { setError('Informe um CEP com 8 dígitos.'); return; }
    const address = { cep, logradouro: street.trim(), numero: number.trim(), complemento: complement.trim(), bairro: district.trim(), cidade: city.trim().replace(/\s+/g, ' '), estado: state };
    setError(''); setSaving(true); onBusyChange(true);
    try {
      const input = {
        nome: name.trim(), tipo_pessoa: personType, telefone_whatsapp: phone.replace(/\D/g, ''),
        cpf: personType === 'PF' ? document || null : null,
        cnpj: personType === 'PJ' ? document : null,
        data_nascimento: personType === 'PF' ? birthday || null : null,
        endereco: Object.values(address).some(Boolean) ? address : null,
      };
      const saved = client ? await updateClient(client.id, input) : await createClient(input);
      onSaved(saved);
    } catch (reason) {
      const fields = reason instanceof ApiError ? Object.values(reason.fieldErrors).join(' ') : '';
      setError(fields || (reason instanceof Error ? reason.message : 'Não foi possível salvar o cliente.'));
    } finally { setSaving(false); onBusyChange(false); }
  }

  return <form className="client-form" onSubmit={submit} aria-busy={saving}>
    <fieldset disabled={saving}>
      <div className="client-person-choice" role="group" aria-label="Tipo de pessoa">
        <button type="button" aria-pressed={personType === 'PF'} onClick={() => setPersonType('PF')}><IoPersonOutline aria-hidden="true" />Pessoa física</button>
        <button type="button" aria-pressed={personType === 'PJ'} onClick={() => setPersonType('PJ')}><IoBusinessOutline aria-hidden="true" />Pessoa jurídica</button>
      </div>
      <label htmlFor="client-name">{personType === 'PJ' ? 'Razão social' : 'Nome completo'}</label>
      <input id="client-name" autoComplete={personType === 'PJ' ? 'organization' : 'name'} maxLength={100} required value={name} onChange={event => setName(event.target.value)} />
      <label htmlFor="client-document">{personType === 'PJ' ? 'CNPJ' : 'CPF (opcional)'}</label>
      <input id="client-document" inputMode={personType === 'PF' ? 'numeric' : 'text'} maxLength={personType === 'PF' ? 14 : 18} required={personType === 'PJ'} placeholder={personType === 'PF' ? '000.000.000-00' : '00.000.000/0000-00'} value={personType === 'PF' ? cpf : cnpj} onChange={event => personType === 'PF' ? setCpf(event.target.value) : setCnpj(event.target.value.toUpperCase())} />
      <label htmlFor="client-phone">Telefone de contato</label>
      <input id="client-phone" type="tel" autoComplete="tel" placeholder="(87) 99999-9999" maxLength={25} required value={phone} onChange={event => setPhone(event.target.value)} />
      <h3 className="client-form-section">Endereço</h3>
      <label htmlFor="client-postal-code">CEP</label><input id="client-postal-code" inputMode="numeric" autoComplete="postal-code" maxLength={9} placeholder="00000-000" value={postalCode} onChange={event => setPostalCode(event.target.value)} />
      <label htmlFor="client-street">Logradouro</label><input id="client-street" autoComplete="address-line1" maxLength={200} value={street} onChange={event => setStreet(event.target.value)} />
      <div className="client-location-fields"><div><label htmlFor="client-number">Número</label><input id="client-number" maxLength={20} value={number} onChange={event => setNumber(event.target.value)} /></div><div><label htmlFor="client-complement">Complemento</label><input id="client-complement" autoComplete="address-line2" maxLength={100} value={complement} onChange={event => setComplement(event.target.value)} /></div></div>
      <label htmlFor="client-district">Bairro</label><input id="client-district" maxLength={100} value={district} onChange={event => setDistrict(event.target.value)} />
      <div className="client-location-fields"><div><label htmlFor="client-state">Estado</label><select id="client-state" autoComplete="address-level1" required={Boolean(city.trim())} value={state} onChange={event => setState(event.target.value)}><option value="">Selecionar</option>{brazilStates.map(([uf, label]) => <option key={uf} value={uf}>{label} · {uf}</option>)}</select></div><div><label htmlFor="client-city">Cidade</label><input id="client-city" autoComplete="address-level2" maxLength={100} value={city} onChange={event => setCity(event.target.value)} /></div></div>
      {personType === 'PF' && <details className="client-complementary"><summary>Dados complementares</summary><label htmlFor="client-birthday">Nascimento (opcional)</label><input id="client-birthday" type="date" max={today} value={birthday} onChange={event => setBirthday(event.target.value)} /></details>}
    </fieldset>
    {error && <p className="clients-form-error" role="alert">{error}</p>}
    <div className="client-drawer-actions"><button className="clients-button" type="button" disabled={saving} onClick={onCancel}>Cancelar</button><button className="clients-button clients-new" type="submit" disabled={saving}>{saving ? 'Salvando…' : client ? 'Salvar alterações' : 'Cadastrar cliente'}</button></div>
  </form>;
}

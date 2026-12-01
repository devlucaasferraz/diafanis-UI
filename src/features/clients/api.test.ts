import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient, fetchClients, updateClient } from './api';
import { apiFetch } from '@/shared/api-client';
vi.mock('@/shared/api-client', async importOriginal => ({
  ...await importOriginal<typeof import('@/shared/api-client')>(), apiFetch: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());
const client = { id: '1', nome: 'Maria', telefone_whatsapp: null, data_nascimento: null };
describe('Catálogo de clientes', () => {
  it('carrega todas as páginas e aceita dados opcionais nulos', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response(JSON.stringify({ results: [client], next: 'https://api.diafanis.app.br/api/clientes/?page=2' })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ ...client, id: '2' }], next: null })));
    expect(await fetchClients()).toHaveLength(2);
    expect(apiFetch).toHaveBeenLastCalledWith('/api/clientes/?page=2', { signal: undefined });
  });
  it('rejeita resposta inválida em vez de retornar uma lista vazia', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ detail: 'inválido' })));
    await expect(fetchClients()).rejects.toThrow('formato inválido');
  });
  it('não encaminha a sessão a outro domínio pela paginação', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ results: [client], next: 'https://outro.exemplo/api/clientes/' })));
    await expect(fetchClients()).rejects.toThrow('Paginação inválida');
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
  it('propaga falhas de autorização', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ detail: 'Sem permissão.' }), { status: 403 }));
    await expect(fetchClients()).rejects.toThrow('Sem permissão.');
  });
});


describe('Cadastro de clientes', () => {
  it('envia somente dados do formulário, preservando o escritório definido na sessão', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify(client), { status: 201 }));
    const payload = { nome: 'Maria', telefone_whatsapp: '87999991234', cpf: null, data_nascimento: null };
    expect(await createClient(payload)).toMatchObject({ id: '1', fullName: 'Maria' });
    expect(apiFetch).toHaveBeenCalledWith('/api/clientes/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  });
  it('propaga rejeição da API sem retornar cliente fictício', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ detail: 'Sem permissão.' }), { status: 403 }));
    await expect(createClient({ nome: 'Maria', telefone_whatsapp: '87999991234' })).rejects.toThrow('Sem permissão.');
  });
});


describe('Edição de clientes', () => {
  it('atualiza pelo identificador preservando CPF e nascimento no retorno', async () => {
    const payload = { nome: 'Maria Oliveira', telefone_whatsapp: '87999991234', cpf: '12345678901', data_nascimento: '1990-12-01' };
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ ...payload, id: '1' })));
    expect(await updateClient('1', payload)).toMatchObject({ id: '1', cpf: '12345678901', birthDate: '1990-12-01' });
    expect(apiFetch).toHaveBeenCalledWith('/api/clientes/1/', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  });
});


describe('Contrato PF/PJ e endereço', () => {
  const address = { cep: '48900000', logradouro: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Juazeiro', estado: 'BA' };
  const payload = { nome: 'Almeida Ltda.', tipo_pessoa: 'PJ' as const, cnpj: '12ABC34501DE35', cpf: null, telefone_whatsapp: '87999991234', endereco: address };
  const metadata = { actions: { POST: { tipo_pessoa: {}, cnpj: {}, endereco: { children: Object.fromEntries(Object.keys(address).map(key => [key, {}])) } } } };
  it('não envia um novo cadastro PJ se o serviço ainda não aceita os campos', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ actions: { POST: { cpf: {} } } })));
    await expect(createClient(payload)).rejects.toThrow('precisa ser atualizado');
    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(apiFetch).toHaveBeenCalledWith('/api/clientes/', { method: 'OPTIONS' });
  });
  it('envia endereço aninhado e confirma PJ, documento e localidade no retorno', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response(JSON.stringify(metadata)))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...payload, id: 'pj' }), { status: 201 }));
    expect(await createClient(payload)).toMatchObject({ personType: 'PJ', cnpj: payload.cnpj, address });
    expect(apiFetch).toHaveBeenLastCalledWith('/api/clientes/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  });
  it('não confirma sucesso se o servidor ignorar o tipo e o endereço', async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response(JSON.stringify(metadata)))
      .mockResolvedValueOnce(new Response(JSON.stringify(client), { status: 201 }));
    await expect(createClient(payload)).rejects.toThrow('não confirmou todos os dados');
  });
});

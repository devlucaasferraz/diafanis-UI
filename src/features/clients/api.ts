import { z } from 'zod';
import { apiFetch, getApiBaseUrl, parseApiError } from '@/shared/api-client';
import type { ClientAddress, ClientRecord } from './types';

const addressSchema = z.object({
  cep: z.string().default(''), logradouro: z.string().default(''), numero: z.string().default(''),
  complemento: z.string().default(''), bairro: z.string().default(''), cidade: z.string().default(''), estado: z.string().default(''),
});

const clientSchema = z.object({
  id: z.union([z.string(), z.number()]),
  nome: z.string(),
  cpf: z.string().nullish(),
  tipo_pessoa: z.enum(['PF', 'PJ']).optional(),
  cnpj: z.string().nullish(),
  endereco: addressSchema.nullish(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  telefone_whatsapp: z.string().nullish(),
  data_nascimento: z.string().nullish(),
});

function mapClient(client: z.infer<typeof clientSchema>): ClientRecord {
  return {
    id: String(client.id), fullName: client.nome,
    name: client.nome.trim().split(/\s+/)[0] || 'Cliente',
    personType: client.tipo_pessoa ?? 'PF', cnpj: client.cnpj ?? '',
    address: client.endereco ?? null, createdAt: client.created_at, updatedAt: client.updated_at,
    phone: client.telefone_whatsapp ?? '', birthDate: client.data_nascimento ?? '', cpf: client.cpf ?? '',
  };
}

export async function fetchClients(signal?: AbortSignal): Promise<ClientRecord[]> {
  let path: string | null = '/api/clientes/';
  const clients: ClientRecord[] = [];
  const visited = new Set<string>();
  while (path) {
    if (visited.has(path)) throw new Error('Paginação inválida de clientes.');
    visited.add(path);
    const response = await apiFetch(path, { signal });
    if (!response.ok) throw await parseApiError(response);
    const data = await response.json();
    const parsed = clientSchema.array().safeParse(Array.isArray(data) ? data : data?.results);
    if (!parsed.success) throw new Error('A API retornou clientes em formato inválido.');
    clients.push(...parsed.data.map(mapClient));
    if (!Array.isArray(data) && data.next) {
      const next = new URL(data.next, getApiBaseUrl());
      if (next.origin !== new URL(getApiBaseUrl()).origin || next.pathname !== '/api/clientes/') {
        throw new Error('Paginação inválida de clientes.');
      }
      path = next.pathname + next.search;
    } else path = null;
  }
  return clients;
}


export interface ClientInput {
  nome: string;
  telefone_whatsapp: string;
  cpf?: string | null;
  tipo_pessoa?: 'PF' | 'PJ';
  cnpj?: string | null;
  endereco?: ClientAddress | null;
  data_nascimento?: string | null;
}

// Evita que uma API anterior ignore campos novos e crie uma PF no lugar de PJ.
async function ensureClientFields(input: ClientInput) {
  const required = [
    ...(input.tipo_pessoa === 'PJ' ? ['tipo_pessoa', 'cnpj'] : []),
    ...(input.endereco ? ['endereco'] : []),
  ];
  if (!required.length) return;
  const response = await apiFetch('/api/clientes/', { method: 'OPTIONS' });
  if (!response.ok) throw await parseApiError(response);
  const metadata = await response.json();
  if (required.some(field => !metadata?.actions?.POST?.[field]) ||
      (input.endereco && Object.keys(input.endereco).some(field => !metadata?.actions?.POST?.endereco?.children?.[field]))) {
    throw new Error('O serviço precisa ser atualizado para salvar os dados deste cadastro.');
  }
}

function confirmClient(client: ClientRecord, input: ClientInput) {
  if ((input.tipo_pessoa === 'PJ' && (client.personType !== 'PJ' || client.cnpj !== input.cnpj)) ||
      (input.endereco === null && Boolean(client.address)) ||
      (input.endereco && Object.entries(input.endereco).some(([key, value]) => client.address?.[key as keyof ClientAddress] !== value))) {
    throw new Error('O serviço não confirmou todos os dados. Atualize a lista antes de tentar novamente.');
  }
  return client;
}

export async function createClient(input: ClientInput): Promise<ClientRecord> {
  await ensureClientFields(input);
  const response = await apiFetch('/api/clientes/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await parseApiError(response);
  const parsed = clientSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('Não foi possível confirmar os dados do cliente criado. Atualize a lista antes de tentar cadastrar novamente.');
  return confirmClient(mapClient(parsed.data), input);
}


export async function updateClient(id: string, input: ClientInput): Promise<ClientRecord> {
  await ensureClientFields(input);
  const response = await apiFetch(`/api/clientes/${encodeURIComponent(id)}/`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
  if (!response.ok) throw await parseApiError(response);
  const parsed = clientSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('Não foi possível confirmar a atualização. Atualize a lista antes de tentar novamente.');
  return confirmClient(mapClient(parsed.data), input);
}

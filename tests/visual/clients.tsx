// Fixture exclusivamente visual. Não faz requisições nem grava dados na API.
import React from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider } from '@tanstack/react-router';
import { ClientsPage } from '../../src/features/clients/ClientsPage';
import { RelationshipPage } from '../../src/features/messages/RelationshipPage';
import '../../src/styles/globals.css';
import '../../src/styles/prisma.css';
import '../../src/features/landing/landing.css';
const birthday = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(new Date());
const address = (cidade: string, estado: string, cep = '', logradouro = '', numero = '') => ({ cidade, estado, cep, logradouro, numero, complemento: '', bairro: 'Centro' });
const clients = [
  { id: '1', nome: 'Maria Oliveira', tipo_pessoa: 'PF', cpf: '12345678901', cnpj: null, telefone_whatsapp: '87999991234', data_nascimento: `1990${birthday.slice(4)}`, endereco: address('Petrolina', 'PE', '56300000', 'Rua das Acácias', '100'), created_at: '2026-10-12T12:00:00Z', updated_at: '2026-11-28T15:00:00Z' },
  { id: '2', nome: 'João Santos', tipo_pessoa: 'PF', cpf: '98765432100', cnpj: null, telefone_whatsapp: '87988881234', data_nascimento: null, endereco: address('Juazeiro', 'BA', '48900000', 'Rua do Comércio', '25'), created_at: '2026-11-02T12:00:00Z', updated_at: '2026-11-27T12:00:00Z' },
  { id: '3', nome: 'Rafael Carvalho', tipo_pessoa: 'PF', cpf: '45678912300', cnpj: null, telefone_whatsapp: '87977771234', data_nascimento: null, endereco: address('Petrolina', 'PE'), created_at: '2026-11-10T12:00:00Z', updated_at: '2026-11-20T12:00:00Z' },
  { id: '4', nome: 'Almeida Comércio Ltda.', tipo_pessoa: 'PJ', cpf: null, cnpj: '12ABC34501DE35', telefone_whatsapp: '7433331234', data_nascimento: null, endereco: address('Juazeiro', 'BA', '48900000', 'Avenida Central', '250'), created_at: '2026-11-12T12:00:00Z', updated_at: '2026-11-29T12:00:00Z' },
  { id: '5', nome: 'Vale do Sol Transportes Ltda.', tipo_pessoa: 'PJ', cpf: null, cnpj: '11222333000181', telefone_whatsapp: '8733334567', data_nascimento: null, endereco: address('Petrolina', 'PE', '56300000', 'Avenida das Flores', '40'), created_at: '2026-11-15T12:00:00Z', updated_at: '2026-11-30T12:00:00Z' },
  { id: '6', nome: 'Beatriz Costa', tipo_pessoa: 'PF', cpf: '32165498700', cnpj: null, telefone_whatsapp: '81999995555', data_nascimento: null, endereco: address('Recife', 'PE'), created_at: '2026-11-19T12:00:00Z', updated_at: '2026-11-28T12:00:00Z' },
];

window.fetch = async (request, init) => {
  if (init?.method === 'OPTIONS') return new Response(JSON.stringify({ actions: { POST: { tipo_pessoa: {}, cnpj: {}, endereco: { children: Object.fromEntries(['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado'].map(key => [key, {}])) } } } }));
  if (init?.method === 'POST') {
    const client = { ...JSON.parse(String(init.body)), id: String(clients.length + 1) };
    clients.push(client);
    return new Response(JSON.stringify(client), { status: 201 });
  }
  if (init?.method === 'PATCH') {
    const id = String(request).split('/').filter(Boolean).pop();
    const client = clients.find(item => item.id === id);
    Object.assign(client!, JSON.parse(String(init.body)));
    return new Response(JSON.stringify(client), { status: 200 });
  }
  return new Response(JSON.stringify(clients), { status: 200 });
};
const root = createRootRoute({ component: () => <div className="prisma-theme" style={{ minHeight: '100vh', background: '#151515' }}>
  <div style={{ padding: '8px 28px', fontSize: 12, color: '#aaa' }}>Fixture visual · dados fictícios de teste</div>
  <nav aria-label="Telas" style={{ padding: '12px 28px', display: 'flex', gap: 24, color: '#ccc', fontSize: 13 }}><Link to="/clients">Clientes</Link><Link to="/messages">Relacionamento</Link></nav>
  <Outlet />
</div> });
const directory = createRoute({ getParentRoute: () => root, path: '/clients', component: ClientsPage });
const messages = createRoute({ getParentRoute: () => root, path: '/messages', validateSearch: (s: Record<string, unknown>) => ({ clientId: typeof s.clientId === 'string' ? s.clientId : undefined }), component: () => <RelationshipPage key={messages.useSearch().clientId} initialClientId={messages.useSearch().clientId} /> });
const router = createRouter({ routeTree: root.addChildren([directory, messages]), history: createMemoryHistory({ initialEntries: ['/clients'] }) });
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);

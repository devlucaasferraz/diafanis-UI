// Fixture exclusivamente visual. Não faz requisições nem grava dados na API.
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { ClientsPage } from '../../src/features/clients/ClientsPage';
import { MessagesContainer } from '../../src/features/messages/MessagesContainer';
import { TriageContainer } from '../../src/features/triage/TriageContainer';
import '../../src/styles/globals.css';
import '../../src/styles/prisma.css';
import '../../src/features/landing/landing.css';

// A demonstração termina na animação: nunca abre conversas com números fictícios.
const originalOpen = window.open.bind(window);
function stopDemoWhatsApp(url: string) {
  if (!/^https:\/\/(wa\.me|web\.whatsapp\.com)(\/|$)/.test(url)) return false;
  const status = document.getElementById('demo-status');
  if (status) status.textContent = 'Transição demonstrada. Nenhuma conversa foi aberta e nenhuma mensagem foi enviada.';
  return true;
}
window.open = ((url, target, features) => stopDemoWhatsApp(String(url ?? '')) ? null : originalOpen(url, target, features)) as typeof window.open;
document.addEventListener('click', event => {
  const anchor = (event.target as Element).closest('a');
  if (anchor && stopDemoWhatsApp(anchor.href)) event.preventDefault();
});

const birthday = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Recife',
}).format(new Date());
const address = (
  cidade: string,
  estado: string,
  cep = '',
  logradouro = '',
  numero = ''
) => ({
  cidade,
  estado,
  cep,
  logradouro,
  numero,
  complemento: '',
  bairro: 'Centro',
});

const clients = [
  {
    id: '1',
    nome: 'Maria Oliveira',
    tipo_pessoa: 'PF',
    cpf: '12345678901',
    cnpj: null,
    telefone_whatsapp: '87999991234',
    data_nascimento: `1990${birthday.slice(4)}`,
    endereco: address('Petrolina', 'PE', '56300000', 'Rua das Acácias', '100'),
    created_at: '2026-10-12T12:00:00Z',
    updated_at: '2026-11-28T15:00:00Z',
  },
  {
    id: '2',
    nome: 'João Santos',
    tipo_pessoa: 'PF',
    cpf: '98765432100',
    cnpj: null,
    telefone_whatsapp: '87988881234',
    data_nascimento: null,
    endereco: address('Juazeiro', 'BA', '48900000', 'Rua do Comércio', '25'),
    created_at: '2026-11-02T12:00:00Z',
    updated_at: '2026-11-27T12:00:00Z',
  },
  {
    id: '3',
    nome: 'Rafael Carvalho',
    tipo_pessoa: 'PF',
    cpf: '45678912300',
    cnpj: null,
    telefone_whatsapp: '87977771234',
    data_nascimento: null,
    endereco: address('Petrolina', 'PE'),
    created_at: '2026-11-10T12:00:00Z',
    updated_at: '2026-11-20T12:00:00Z',
  },
  {
    id: '4',
    nome: 'Almeida Comércio Ltda.',
    tipo_pessoa: 'PJ',
    cpf: null,
    cnpj: '12ABC34501DE35',
    telefone_whatsapp: '7433331234',
    data_nascimento: null,
    endereco: address('Juazeiro', 'BA', '48900000', 'Avenida Central', '250'),
    created_at: '2026-11-12T12:00:00Z',
    updated_at: '2026-11-29T12:00:00Z',
  },
];

const processes = [
  {
    id: 'p1',
    cliente: '1',
    numero_processo: '0012849-73.2026.8.17.1130',
    vara: '2ª Vara Cível',
    comarca_nome: 'Petrolina/PE',
    status: 'Em Andamento',
  },
];

const docs = [
  {
    id: 'd1',
    cliente: '1',
    processo: 'p1',
    triagem: 't1',
    nome: 'identidade_maria.png',
    tipo_documento: 'Documento de identidade',
    url_arquivo: '/api/documentos/d1/download/',
    formato: 'image',
    tamanho: '420 KB',
    status: 'APROVADO',
    created_at: '2026-11-26T10:00:00Z',
    updated_at: '2026-11-26T10:12:00Z',
  },
  {
    id: 'd2',
    cliente: '1',
    processo: 'p1',
    triagem: 't1',
    nome: 'comprovante_residencia.png',
    tipo_documento: 'Comprovante de residência',
    url_arquivo: '/api/documentos/d2/download/',
    formato: 'image',
    tamanho: '310 KB',
    status: 'APROVADO',
    created_at: '2026-11-26T10:02:00Z',
    updated_at: '2026-11-26T10:14:00Z',
  },
  {
    id: 'd3',
    cliente: '1',
    processo: 'p1',
    triagem: 't1',
    nome: 'procuracao_assinada.png',
    tipo_documento: 'Procuração',
    url_arquivo: '/api/documentos/d3/download/',
    formato: 'image',
    tamanho: '510 KB',
    status: 'EM_ANALISE',
    created_at: '2026-11-26T10:05:00Z',
    updated_at: '2026-11-26T10:15:00Z',
  },
  {
    id: 'd4',
    cliente: '2',
    processo: null,
    triagem: 't2',
    nome: 'Aguardando envio pelo cliente',
    tipo_documento: 'RG / CPF',
    url_arquivo: '',
    formato: 'pdf',
    status: 'PENDENTE',
    created_at: '2026-12-01T09:10:00Z',
    updated_at: '2026-12-01T09:10:00Z',
  },
  {
    id: 'd5',
    cliente: '3',
    processo: null,
    triagem: 't3',
    nome: 'Aguardando envio pelo cliente',
    tipo_documento: 'Comprovante de residência',
    url_arquivo: '',
    formato: 'pdf',
    status: 'PENDENTE',
    created_at: '2026-12-01T08:40:00Z',
    updated_at: '2026-12-01T08:40:00Z',
  },
  {
    id: 'd6',
    cliente: '4',
    processo: null,
    triagem: null,
    nome: 'contrato_social_almeida.png',
    tipo_documento: 'Contrato Social',
    url_arquivo: '/api/documentos/d6/download/',
    formato: 'image',
    tamanho: '890 KB',
    status: 'APROVADO',
    created_at: '2026-10-15T14:00:00Z',
    updated_at: '2026-10-15T14:00:00Z',
  },
];

const triagens = [
  {
    id: 't2',
    protocolo: 'TRI-2026-042',
    cliente: clients[1],
    processo: null,
    area_motivo: 'Aposentadoria Rural',
    status_triagem: 'INTERVENCAO_MANUAL',
    motivo_relatado:
      'Estou com dificuldade para enviar o documento. Alguém pode me ajudar?',
    ultima_mensagem: 'Consultando a equipe. Já vamos ajudar você.',
    ultima_mensagem_em: '2026-12-01T09:42:00Z',
    alerta_dificuldade: 'Cliente solicitou atendimento humano pelo WhatsApp.',
    bot_pausado: false,
    arquivado: false,
    documentos: [docs[3]],
    created_at: '2026-12-01T09:10:00Z',
    updated_at: '2026-12-01T09:42:00Z',
  },
  {
    id: 't1',
    protocolo: 'TRI-2026-041',
    cliente: clients[0],
    processo: processes[0],
    area_motivo: 'Cível / Consumidor',
    status_triagem: 'PRONTO_PARA_ANALISE',
    motivo_relatado: 'Documentos enviados para a audiência.',
    ultima_mensagem: 'Documentos recebidos. Obrigado!',
    ultima_mensagem_em: '2026-11-30T16:15:00Z',
    alerta_dificuldade: '',
    bot_pausado: false,
    arquivado: false,
    documentos: [docs[0], docs[1], docs[2]],
    created_at: '2026-11-26T10:00:00Z',
    updated_at: '2026-11-30T16:15:00Z',
  },
  {
    id: 't3',
    protocolo: 'TRI-2026-040',
    cliente: clients[2],
    processo: null,
    area_motivo: 'Reclamatória Trabalhista',
    status_triagem: 'COLETA_EM_ANDAMENTO',
    motivo_relatado: 'Coleta de documentação trabalhista.',
    ultima_mensagem: 'Aguardando envio do comprovante de residência.',
    ultima_mensagem_em: '2026-12-01T08:40:00Z',
    alerta_dificuldade: '',
    bot_pausado: false,
    arquivado: false,
    documentos: [docs[4]],
    created_at: '2026-12-01T08:40:00Z',
    updated_at: '2026-12-01T08:40:00Z',
  },
];

window.fetch = async (request, init) => {
  const url = String(request);
  if (url.includes('/api/notificacoes/')) return new Response(JSON.stringify([{ id: 'note-example', titulo: 'Revisar documentos recebidos', texto: 'Notificação de exemplo para revisar os arquivos do cliente.', prazo: '2026-12-10', lida: false, receptor: 'lawyer-example', processo: null, advogado_assinante: null, created_at: '2026-12-01T12:00:00Z' }]), {status: 200});
  if (url.includes('/api/mensagens/modelos/')) return new Response(JSON.stringify([{ id: 'template-example', titulo: 'Solicitação de documentos', texto: 'Olá! Segue a lista de documentos necessários para o atendimento.', criador: 'lawyer-example', updated_at: '2026-12-01T12:00:00Z' }]), {status: 200});
  if (url.includes('/api/mensagens/')) return new Response(JSON.stringify([{ id: 'message-example', titulo: 'Orientações para o atendimento', texto: 'Olá, Maria. Separe seus documentos para a análise do escritório.', urgente: false, destinatario: clients[0].id, destinatario_detalhes: clients[0], remetente: 'lawyer-example', modelo: null, fatura: null, processo: null, data_disparo: '2026-12-02T12:00:00Z', enviado: null, created_at: '2026-12-01T12:00:00Z' }]), {status: 200});
  if (url.includes('/api/triagens/') && url.includes('/historico/')) {
    return new Response(
      JSON.stringify([
        {
          id: 'h1',
          triagem: 't2',
          documento: null,
          tipo: 'SESSAO_CRIADA',
          mensagem: 'Bot Diafanís iniciou a coleta de documentos.',
          enviado_whatsapp: false,
          created_at: '2026-12-01T09:10:00Z',
        },
      ]),
      { status: 200 }
    );
  }
  if (url.includes('/api/triagens/') && url.includes('/alternar-bot/')) {
    const id = url.split('/api/triagens/')[1].split('/')[0];
    const body = JSON.parse(String(init?.body || '{}'));
    const target = triagens.find((t) => t.id === id)!;
    target.bot_pausado = Boolean(body.bot_pausado);
    return new Response(JSON.stringify(target), { status: 200 });
  }
  if (url.includes('/api/triagens/')) {
    return new Response(JSON.stringify(triagens), { status: 200 });
  }
  if (url.includes('/api/documentos/') && url.includes('/download/')) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(0, 0, 480, 300);
      ctx.fillStyle = '#e4e4e4';
      ctx.font = '20px sans-serif';
      ctx.fillText('Documento de exemplo · Diafanís', 40, 150);
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob([''], { type: 'image/png' })), 'image/png')
    );
    return new Response(blob, {
      status: 200,
      headers: { 'Content-Type': 'image/png' },
    });
  }
  if (url.includes('/api/documentos/') && url.includes('/aprovar/')) {
    const id = url.split('/api/documentos/')[1].split('/')[0];
    const target = docs.find((d) => d.id === id)!;
    target.status = 'APROVADO';
    const tri = triagens.find((t) => t.id === target.triagem) || null;
    return new Response(JSON.stringify({ documento: target, triagem: tri }), {
      status: 200,
    });
  }
  if (url.includes('/api/documentos/') && init?.method === 'POST') {
    const form = init.body as FormData;
    const file = form.get('arquivo') as File;
    const created = {
      id: `d-${docs.length + 1}`,
      cliente: String(form.get('cliente') || '1'),
      processo: form.get('processo') ? String(form.get('processo')) : null,
      triagem: form.get('triagem') ? String(form.get('triagem')) : null,
      nome: file?.name || 'documento.pdf',
      tipo_documento: String(form.get('tipo_documento') || 'Documento'),
      url_arquivo: `/api/documentos/d-${docs.length + 1}/download/`,
      formato: file?.type?.startsWith('image/') ? 'image' : 'pdf',
      tamanho: String(form.get('tamanho') || '120 KB'),
      status: String(form.get('status') || 'PENDENTE'),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    docs.unshift(created);
    return new Response(JSON.stringify(created), { status: 201 });
  }
  if (url.includes('/api/documentos/')) {
    const approved = url.includes('APROVADO')
      ? docs.filter((d) => d.status === 'APROVADO')
      : docs;
    return new Response(JSON.stringify(approved), { status: 200 });
  }
  if (url.includes('/api/processos/')) {
    return new Response(JSON.stringify(processes), { status: 200 });
  }
  if (init?.method === 'OPTIONS') {
    return new Response(
      JSON.stringify({
        actions: {
          POST: {
            tipo_pessoa: {},
            cnpj: {},
            endereco: {
              children: Object.fromEntries(
                [
                  'cep',
                  'logradouro',
                  'numero',
                  'complemento',
                  'bairro',
                  'cidade',
                  'estado',
                ].map((key) => [key, {}])
              ),
            },
          },
        },
      })
    );
  }
  if (init?.method === 'POST') {
    const client = {
      ...JSON.parse(String(init.body)),
      id: String(clients.length + 1),
    };
    clients.push(client);
    return new Response(JSON.stringify(client), { status: 201 });
  }
  if (init?.method === 'PATCH') {
    const id = url.split('/').filter(Boolean).pop();
    const client = clients.find((item) => item.id === id);
    Object.assign(client!, JSON.parse(String(init.body)));
    return new Response(JSON.stringify(client), { status: 200 });
  }
  return new Response(JSON.stringify(clients), { status: 200 });
};

const root = createRootRoute({
  component: () => (
    <div
      className="prisma-theme"
      style={{ minHeight: '100vh', background: '#151515' }}
    >
      <div style={{ padding: '8px 28px', fontSize: 12, color: '#aaa' }}>
        Demonstração · dados fictícios. Alterações não são salvas e o WhatsApp não será aberto.
        <p id="demo-status" role="status" />
        <a href="/triage">Voltar ao sistema</a>
      </div>
      <nav
        aria-label="Telas"
        style={{
          padding: '12px 28px',
          display: 'flex',
          gap: 24,
          color: '#ccc',
          fontSize: 13,
        }}
      >
        <Link to="/triage">Atendimento</Link>
        <Link to="/clients">Clientes</Link>
        <Link to="/messages">Mensagens</Link>
      </nav>
      <Outlet />
    </div>
  ),
});

const triage = createRoute({
  getParentRoute: () => root,
  path: '/triage',
  validateSearch: (s: Record<string, unknown>) => ({
    clientId: typeof s.clientId === 'string' ? s.clientId : undefined,
    caseId: typeof s.caseId === 'string' ? s.caseId : undefined,
  }),
  component: () => {
    const search = triage.useSearch();
    return (
      <TriageContainer
        key={`${search.clientId ?? ''}-${search.caseId ?? ''}`}
        initialClientId={search.clientId}
        initialCaseId={search.caseId}
      />
    );
  },
});

const directory = createRoute({
  getParentRoute: () => root,
  path: '/clients',
  component: ClientsPage,
});

const messages = createRoute({
  getParentRoute: () => root,
  path: '/messages',
  component: MessagesContainer,
});

const router = createRouter({
  routeTree: root.addChildren([triage, directory, messages]),
  history: createMemoryHistory({ initialEntries: ['/triage'] }),
});

createRoot(document.getElementById('root')!).render(
  <RouterProvider router={router} />
);

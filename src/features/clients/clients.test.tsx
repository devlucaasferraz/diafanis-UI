import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router';
import { ClientsPage } from './ClientsPage';
import { RelationshipPage } from '@/features/messages/RelationshipPage';
import { createClient, fetchClients, updateClient } from './api';

vi.mock('./api', () => ({ fetchClients: vi.fn(), createClient: vi.fn(), updateClient: vi.fn() }));
const clients = [
  { id: '1', name: 'Maria', fullName: 'Maria Oliveira', personType: 'PF' as const, createdAt: '2026-11-20T12:00:00Z', address: { cep: '56300000', logradouro: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'Petrolina', estado: 'PE' }, phone: '87999991234', birthDate: '1990-12-01', cpf: '12345678901' },
  { id: '2', name: 'João', fullName: 'João Santos', personType: 'PF' as const, address: null, phone: '87988881234', birthDate: '', cpf: '' },
];
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.restoreAllMocks(); });
beforeEach(() => { vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); vi.mocked(fetchClients).mockResolvedValue(clients); });

function renderClients() {
  const root = createRootRoute({ component: Outlet });
  const directory = createRoute({ getParentRoute: () => root, path: '/clients', component: ClientsPage });
  const messages = createRoute({
    getParentRoute: () => root, path: '/messages',
    validateSearch: (search: Record<string, unknown>) => ({ clientId: typeof search.clientId === 'string' ? search.clientId : undefined }),
    component: () => <RelationshipPage initialClientId={messages.useSearch().clientId} />,
  });
  const triage = createRoute({
    getParentRoute: () => root, path: '/triage',
    validateSearch: (search: Record<string, unknown>) => ({
      tab: search.tab === 'clients' || search.tab === 'triage' ? search.tab : undefined,
      clientId: typeof search.clientId === 'string' ? search.clientId : undefined,
    }),
    component: () => <div>Documentos destino: {triage.useSearch().tab}:{triage.useSearch().clientId}</div>,
  });
  const router = createRouter({ routeTree: root.addChildren([directory, messages, triage]), history: createMemoryHistory({ initialEntries: ['/clients'] }) });
  render(<RouterProvider router={router} />);
  return router;
}

describe('Cadastro de clientes separado do relacionamento', () => {
  it('cadastra pela API e mantém a gestão na lista', async () => {
    const created = { ...clients[1], id: '3', name: 'Ana', fullName: 'Ana Costa' };
    vi.mocked(createClient).mockResolvedValue(created);
    renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Novo cliente' }));
    fireEvent.change(screen.getByLabelText(/Nome completo/), { target: { value: 'Ana Costa' } });
    fireEvent.change(screen.getByLabelText(/Telefone de contato/), { target: { value: '(87) 98888-1234' } });
    vi.mocked(fetchClients).mockResolvedValue([...clients, created]);
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar cliente' }));
    expect(await screen.findByText('Cliente cadastrado.')).toBeInTheDocument();
    expect(createClient).toHaveBeenCalledWith({ nome: 'Ana Costa', tipo_pessoa: 'PF', telefone_whatsapp: '87988881234', cpf: null, cnpj: null, data_nascimento: null, endereco: null });
    expect(await screen.findByRole('button', { name: 'Ver cadastro de Ana Costa' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Personalizar mensagem')).not.toBeInTheDocument();
  });

  it('consulta os dados, edita pelo identificador e atualiza a lista após confirmação', async () => {
    const updated = { ...clients[0], fullName: 'Maria Silva', name: 'Maria', phone: '87977771234' };
    vi.mocked(updateClient).mockResolvedValue(updated);
    renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' }));
    expect(within(screen.getByRole('dialog')).getByText('123.456.789-01')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByText('Petrolina · PE')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar cadastro' }));
    expect(screen.getByLabelText(/CPF/)).toHaveValue('12345678901');
    fireEvent.change(screen.getByLabelText(/Nome completo/), { target: { value: 'Maria Silva' } });
    fireEvent.change(screen.getByLabelText(/Telefone de contato/), { target: { value: '87977771234' } });
    vi.mocked(fetchClients).mockResolvedValue([updated, clients[1]]);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Cadastro atualizado.')).toBeInTheDocument();
    expect(updateClient).toHaveBeenCalledWith('1', { nome: 'Maria Silva', tipo_pessoa: 'PF', telefone_whatsapp: '87977771234', cpf: '12345678901', cnpj: null, data_nascimento: '1990-12-01', endereco: clients[0].address });
    expect(await screen.findByRole('button', { name: 'Ver cadastro de Maria Silva' })).toBeInTheDocument();
  });

  it('mantém o formulário e os dados quando o salvamento é rejeitado', async () => {
    vi.mocked(updateClient).mockRejectedValue(new Error('Sem permissão para editar.'));
    renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' }));
    fireEvent.click(screen.getByRole('button', { name: 'Editar cadastro' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem permissão para editar.');
    expect(screen.getByLabelText(/Nome completo/)).toHaveValue('Maria Oliveira');
    expect(screen.queryByText('Cadastro atualizado.')).not.toBeInTheDocument();
  });

  it('combina busca por CNPJ e filtros de pessoa, estado e cidade', async () => {
    const company = { ...clients[0], id: '3', name: 'Almeida', fullName: 'Almeida Comércio Ltda.', personType: 'PJ' as const, cpf: '', cnpj: '12ABC34501DE35', birthDate: '', address: { ...clients[0].address!, cidade: 'Juazeiro', estado: 'BA' } };
    vi.mocked(fetchClients).mockResolvedValue([...clients, company]);
    renderClients();
    await screen.findByRole('button', { name: 'Ver cadastro de Almeida Comércio Ltda.' });
    expect(screen.queryByRole('columnheader', { name: 'Nascimento' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    fireEvent.click(screen.getByRole('button', { name: /^Pessoa jurídica/ }));
    expect(screen.queryByRole('button', { name: 'Ver cadastro de Maria Oliveira' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por estado' }), { target: { value: 'BA' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por cidade' }), { target: { value: 'juazeiro|BA' } });
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Filtrar por cidade' }), { key: 'Escape', code: 'Escape' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar clientes' }), { target: { value: '12.ABC.345/01DE-35' } });
    expect(screen.getByRole('button', { name: 'Ver cadastro de Almeida Comércio Ltda.' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar clientes' }), { target: { value: 'inexistente' } });
    expect(screen.getByText('Nenhum cliente encontrado.')).toBeInTheDocument();
  });

  it('cadastra PJ com CNPJ e endereço aninhado sem enviar dados exclusivos de PF', async () => {
    const company = { ...clients[1], id: '4', fullName: 'Almeida Ltda.', personType: 'PJ' as const, cpf: '', cnpj: '12ABC34501DE35' };
    vi.mocked(createClient).mockResolvedValue(company);
    renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Novo cliente' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Pessoa jurídica' }));
    expect(dialog.queryByLabelText(/Nascimento/)).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Razão social'), { target: { value: 'Almeida Ltda.' } });
    fireEvent.change(dialog.getByLabelText('CNPJ'), { target: { value: '12.ABC.345/01DE-35' } });
    fireEvent.change(dialog.getByLabelText('Telefone de contato'), { target: { value: '87988881234' } });
    fireEvent.change(dialog.getByLabelText('Estado'), { target: { value: 'BA' } });
    fireEvent.change(dialog.getByLabelText('Cidade'), { target: { value: 'Juazeiro' } });
    vi.mocked(fetchClients).mockResolvedValue([...clients, company]);
    fireEvent.click(dialog.getByRole('button', { name: 'Cadastrar cliente' }));
    expect(await screen.findByText('Cliente cadastrado.')).toBeInTheDocument();
    expect(createClient).toHaveBeenCalledWith(expect.objectContaining({ tipo_pessoa: 'PJ', cpf: null, data_nascimento: null, cnpj: '12ABC34501DE35', endereco: expect.objectContaining({ cidade: 'Juazeiro', estado: 'BA' }) }));
  });

  it('devolve o foco ao cliente ao fechar o overview', async () => {
    renderClients();
    const trigger = await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('apresenta falha da consulta com recuperação em vez de cadastro vazio', async () => {
    vi.mocked(fetchClients).mockRejectedValueOnce(new Error('Acesso negado.'));
    renderClients();
    expect(await screen.findByRole('alert')).toHaveTextContent('Acesso negado.');
    expect(screen.queryByText('Nenhum cliente cadastrado.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' })).toBeInTheDocument();
  });

  it('leva à composição com o mesmo cliente selecionado e dados reais do catálogo', async () => {
    const router = renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' }));
    fireEvent.click(screen.getByRole('link', { name: 'Preparar mensagem' }));
    expect(await screen.findByRole('heading', { name: 'Relacionamento' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Maria Oliveira' })).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ clientId: '1' });
    expect(screen.queryByRole('button', { name: 'Novo cliente' })).not.toBeInTheDocument();
  });

  it('leva ao acervo de documentos aprovados do cliente a partir do overview', async () => {
    const router = renderClients();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cadastro de Maria Oliveira' }));
    fireEvent.click(screen.getByRole('link', { name: 'Documentos aprovados' }));
    expect(await screen.findByText('Documentos destino: clients:1')).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ tab: 'clients', clientId: '1' });
  });
});

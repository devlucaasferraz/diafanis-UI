import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RelationshipPage } from './RelationshipPage';
import { fetchClients } from '@/features/clients/api';
import { isBirthdayToday, relationshipWhatsAppUrl } from './relationship';

vi.mock('@/features/clients/api', () => ({ fetchClients: vi.fn() }));
const clients = [
  { id: '1', name: 'Maria', fullName: 'Maria Oliveira', birthDate: '1990-12-01', phone: '(87) 99999-1234', cpf: '' },
  { id: '2', name: 'João', fullName: 'João Santos', birthDate: '', phone: '', cpf: '' },
];
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
beforeEach(() => { vi.mocked(fetchClients).mockResolvedValue(clients); });

describe('Relacionamento', () => {
  it('prepara texto para WhatsApp sem registrar ou confirmar envio e preserva rascunhos por cliente', async () => {
    render(<RelationshipPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Maria Oliveira/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Aniversário' }));
    fireEvent.change(screen.getByLabelText('Personalizar mensagem'), { target: { value: 'Olá, Maria! Tudo bem? & boas notícias' } });
    const link = screen.getByRole('link', { name: 'Abrir no WhatsApp' });
    expect(link).toHaveAttribute('href', 'https://wa.me/5587999991234?text=Ol%C3%A1%2C%20Maria!%20Tudo%20bem%3F%20%26%20boas%20not%C3%ADcias');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('button', { name: 'Enviar pelo bot' })).toBeDisabled();
    expect(screen.queryByText(/Em breve/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Enviado$/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /João Santos/ }));
    expect(screen.getByLabelText('Personalizar mensagem')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Abrir no WhatsApp' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Maria Oliveira/ }));
    expect(screen.getByLabelText('Personalizar mensagem')).toHaveValue('Olá, Maria! Tudo bem? & boas notícias');
  });

  it('mostra o envio das sugestões do dia junto aos aniversários, sem disparo simulado', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
    render(<RelationshipPage />);
    const suggestions = await screen.findByRole('region', { name: 'Sugestões de hoje' });
    expect(suggestions).toContainElement(screen.getByRole('button', { name: 'Enviar sugestões do dia' }));
    expect(screen.getByRole('button', { name: 'Enviar sugestões do dia' })).toBeDisabled();
    expect(screen.queryByText(/Em breve|mensagens enviadas/i)).not.toBeInTheDocument();
  });

  it('abre o editor no celular e retorna à busca preservando o texto', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ ...window.matchMedia('(max-width: 760px)'), matches: true });
    render(<RelationshipPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Maria Oliveira/ }));
    expect(screen.getAllByRole('button', { name: /Maria Oliveira/ })).toHaveLength(1);
    expect(screen.getByRole('main')).toHaveAttribute('data-detail-open', 'true');
    expect(screen.getByRole('heading', { name: 'Maria Oliveira' })).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Personalizar mensagem'), { target: { value: 'Texto em revisão' } });
    // jsdom não aplica media queries; o fluxo responsivo é inspecionado no navegador.
    fireEvent.click(screen.getByText('Voltar', { selector: 'button' }));
    expect(screen.getByRole('main')).toHaveAttribute('data-detail-open', 'false');
    expect(screen.getByRole('textbox', { name: 'Buscar clientes' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: /Maria Oliveira/ }));
    expect(screen.getByLabelText('Personalizar mensagem')).toHaveValue('Texto em revisão');
  });

  it('abre o cliente recebido da tela de cadastros e não oferece cadastro dentro da composição', async () => {
    render(<RelationshipPage initialClientId="1" />);
    expect(await screen.findByRole('heading', { name: 'Maria Oliveira' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-detail-open', 'true');
    expect(screen.queryByRole('button', { name: 'Novo cliente' })).not.toBeInTheDocument();
  });

  it('trata cliente inexistente no endereço sem abrir um destinatário incorreto', async () => {
    render(<RelationshipPage initialClientId="inexistente" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cliente não encontrado.');
    expect(screen.queryByLabelText('Personalizar mensagem')).not.toBeInTheDocument();
  });

  it('mostra falha da API e permite tentar novamente sem exibir falso vazio', async () => {
    vi.mocked(fetchClients).mockRejectedValueOnce(new Error('Acesso negado.'));
    render(<RelationshipPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Acesso negado.');
    expect(screen.queryByText('Nenhum cliente cadastrado.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('button', { name: /João Santos/ })).toBeInTheDocument();
  });

  it('filtra clientes e distingue ausência de resultados de cadastro vazio', async () => {
    render(<RelationshipPage />);
    await screen.findByRole('button', { name: /João Santos/ });
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar clientes' }), { target: { value: 'inexistente' } });
    expect(screen.getByText('Nenhum cliente encontrado.')).toBeInTheDocument();
  });

  it('não depende de telefone para copiar e informa falha da área de transferência', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('negado'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<RelationshipPage />);
    fireEvent.click(await screen.findByRole('button', { name: /João Santos/ }));
    fireEvent.change(screen.getByLabelText('Personalizar mensagem'), { target: { value: 'Olá João' } });
    fireEvent.click(screen.getByRole('button', { name: 'Copiar mensagem' }));
    expect(await screen.findByText(/Não foi possível copiar/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('Olá João');
  });
});

describe('Regras de relacionamento', () => {
  it('usa a data civil de Recife para aniversários, sem deslocar a data de nascimento', () => {
    expect(isBirthdayToday(clients[0], new Date('2026-12-02T01:00:00Z'))).toBe(true);
    expect(isBirthdayToday(clients[0], new Date('2026-12-02T04:00:00Z'))).toBe(false);
  });
  it('normaliza número local inclusive DDD 55 e rejeita números incompletos', () => {
    expect(relationshipWhatsAppUrl('55999991234', 'Oi')).toBe('https://wa.me/5555999991234?text=Oi');
    expect(relationshipWhatsAppUrl('+55 (87) 99999-1234', 'Oi')).toBe('https://wa.me/5587999991234?text=Oi');
    expect(relationshipWhatsAppUrl('999991234', 'Oi')).toBeNull();
    expect(relationshipWhatsAppUrl(clients[0].phone, '   ')).toBeNull();
  });
});

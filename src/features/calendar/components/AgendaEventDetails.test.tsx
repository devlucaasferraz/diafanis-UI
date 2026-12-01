import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AgendaEventDetails } from './AgendaEventDetails';
import { CalendarActionsProvider } from '../CalendarActionsContext';
import { EventType } from '../event-type.enum';
import type { AgendaEvent } from '../calendar-api.types';
const rights = vi.hoisted(() => ({ canDeleteRecords: true }));
vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'me', nome: 'Ana Costa' }, ...rights }),
}));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
const event: AgendaEvent = {
  id: 'one',
  titulo: 'Reunião contratual',
  descricao: 'Revisar condições',
  tipo_evento: EventType.REUNIAO,
  dia_inteiro: false,
  data_inicio: new Date(2026, 10, 30, 9).toISOString(),
  data_fim: new Date(2026, 10, 30, 10).toISOString(),
  responsavel: 'me',
  responsavel_nome: 'Ana Costa',
  cliente_nome: 'Cliente de teste',
};
function mount(
  item = event,
  update = vi.fn().mockResolvedValue(undefined),
  remove = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <CalendarActionsProvider actions={{ update, remove }}>
      <AgendaEventDetails event={item}>
        <button>Abrir evento</button>
      </AgendaEventDetails>
    </CalendarActionsProvider>,
  );
  return { update, remove };
}
beforeEach(() => {
  rights.canDeleteRecords = true;
});
describe('Detalhes e ações do evento', () => {
  it('edita os dados preenchidos e só fecha após confirmação da API', async () => {
    const user = userEvent.setup();
    const { update } = mount();
    await user.click(screen.getByRole('button', { name: 'Abrir evento' }));
    expect(
      screen
        .getByRole('heading', { name: event.titulo })
        .parentElement?.querySelector('svg'),
    ).toBeInTheDocument();
    expect(screen.getByText('Cliente de teste')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Título')).toHaveValue(event.titulo);
    await user.clear(screen.getByLabelText('Título'));
    await user.type(screen.getByLabelText('Título'), 'Reunião revisada');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        event.id,
        expect.objectContaining({
          titulo: 'Reunião revisada',
          tipo_evento: EventType.REUNIAO,
        }),
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Editar evento' }),
      ).not.toBeInTheDocument(),
    );
  });
  it('exige confirmação para excluir e preserva o diálogo em caso de falha', async () => {
    const user = userEvent.setup(),
      remove = vi
        .fn()
        .mockRejectedValueOnce(new Error('Exclusão negada'))
        .mockResolvedValueOnce(undefined);
    mount(event, undefined, remove);
    await user.click(screen.getByRole('button', { name: 'Abrir evento' }));
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Excluir evento' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Exclusão negada',
    );
    await user.click(screen.getByRole('button', { name: 'Excluir evento' }));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(2));
  });
  it('não permite exclusão para um perfil sem essa permissão', async () => {
    rights.canDeleteRecords = false;
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole('button', { name: 'Abrir evento' }));
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeEnabled();
  });
  it('direciona eventos gerados por prazo ao módulo responsável', async () => {
    const user = userEvent.setup();
    mount({
      ...event,
      tipo_evento: EventType.PRAZO_PROCESSUAL,
      prazo_id: 'deadline',
      prazo_detalhes: {
        titulo: 'Contestação',
        comarca: 'Petrolina/PE',
        data_intimacao: '2026-11-29',
        quantidade_dias: 10,
        tipo_contagem: 'DIAS_UTEIS',
        tipo_contagem_label: 'Dias Úteis',
        status: 'ABERTO',
        status_label: 'Aberto',
      },
    });
    await user.click(screen.getByRole('button', { name: 'Abrir evento' }));
    expect(screen.getByText('Petrolina/PE')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Abrir em Prazos' }),
    ).toHaveAttribute('href', '/deadlines');
    expect(
      screen.queryByRole('button', { name: 'Editar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Excluir' }),
    ).not.toBeInTheDocument();
  });
});

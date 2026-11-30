import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarContainer } from './CalendarContainer';
import { AgendaWeek } from './components/AgendaWeek';
import { AgendaEventForm } from './components/AgendaEventForm';
import { fetchCalendarEvents } from './api';
vi.mock('./api', () => ({
  fetchCalendarEvents: vi.fn(),
  createCalendarEvent: vi.fn(),
}));
vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'me', nome: 'Ana Costa' } }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchCalendarEvents).mockResolvedValue([]);
});
describe('Agenda operacional Prisma', () => {
  it('abre na semana e permite alternar para mês com período real', async () => {
    const user = userEvent.setup();
    render(<CalendarContainer />);
    expect(
      await screen.findByRole('region', { name: 'Calendário semanal' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Semana' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Mês' }));
    expect(
      await screen.findByRole('region', { name: 'Calendário mensal' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /^Novo evento em/ }),
    ).toHaveLength(42);
  });
  it('abre detalhes flutuantes, mantém lembretes desabilitados e devolve foco ao evento', async () => {
    const user = userEvent.setup();
    render(
      <AgendaWeek
        days={[new Date(2026, 10, 24)]}
        today={new Date(2026, 10, 24)}
        events={[
          {
            id: 'event',
            titulo: 'Audiência de conciliação',
            tipo_evento: 'AUDIENCIA',
            responsavel: 'me',
            data_inicio: new Date(2026, 10, 24, 10).toISOString(),
            data_fim: new Date(2026, 10, 24, 11).toISOString(),
            dia_inteiro: false,
          },
        ]}
      />,
    );
    const trigger = screen.getByRole('button', {
      name: /^Audiência de conciliação/,
    });
    await user.click(trigger);
    expect(
      screen.getByRole('dialog', { name: 'Audiência de conciliação' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ana Costa')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Preparar lembrete' }),
    ).toBeDisabled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exibe erro e permite recuperar sem dados fictícios', async () => {
    vi.mocked(fetchCalendarEvents).mockRejectedValueOnce(
      new Error('Sem permissão'),
    );
    render(<CalendarContainer />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem permissão');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(
      await screen.findByRole('region', { name: 'Calendário semanal' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum evento');
  });
  it('mantém o formulário e seus dados quando a API rejeita a criação', async () => {
    const save = vi.fn().mockRejectedValue(new Error('Escopo insuficiente')),
      close = vi.fn();
    render(
      <AgendaEventForm
        date={new Date(2026, 10, 24)}
        onSave={save}
        onClose={close}
      />,
    );
    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Reunião de revisão' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar evento' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Escopo insuficiente',
    );
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Título')).toHaveValue('Reunião de revisão');
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Reunião de revisão',
        dia_inteiro: false,
      }),
    );
  });
  it('impede intervalo inválido e fecha somente após persistência', async () => {
    const save = vi.fn().mockResolvedValue(undefined),
      close = vi.fn();
    render(
      <AgendaEventForm
        date={new Date(2026, 10, 24)}
        onSave={save}
        onClose={close}
      />,
    );
    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Audiência' },
    });
    fireEvent.change(screen.getByLabelText('Horário de término'), {
      target: { value: '08:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar evento' }));
    expect(screen.getByRole('alert')).toHaveTextContent('posterior');
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Horário de término'), {
      target: { value: '11:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar evento' }));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  });
});

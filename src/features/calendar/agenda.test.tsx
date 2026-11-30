import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarContainer } from './CalendarContainer';
import { AgendaWeek } from './components/AgendaWeek';
import { AgendaMonth } from './components/AgendaMonth';
import { AgendaToolbar } from './components/AgendaToolbar';
import { visibleDays, dateKey } from './calendar-dates';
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
  it('mostra a inicial do mês em maiúscula sem capitalizar a preposição', () => {
    render(
      <AgendaToolbar
        date={new Date(2026, 10, 1)}
        view="month"
        onView={vi.fn()}
        onShift={vi.fn()}
        onToday={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('heading', { name: 'Novembro de 2026' }),
    ).toBeInTheDocument();
  });

  it('identifica meses adjacentes na virada do ano e preserva eventos e criação nesses dias', () => {
    const date = new Date(2027, 0, 15),
      create = vi.fn();
    render(
      <AgendaMonth
        days={visibleDays(date, 'month')}
        date={date}
        today={date}
        onCreate={create}
        events={[
          {
            id: 'adjacent-event',
            titulo: 'Revisão de dezembro',
            tipo_evento: 'REUNIAO',
            dia_inteiro: false,
            data_inicio: new Date(2026, 11, 28, 9).toISOString(),
            data_fim: new Date(2026, 11, 28, 10).toISOString(),
          },
        ]}
      />,
    );
    const december = screen.getByRole('button', {
      name: /28 de dezembro de 2026/,
    });
    const january = screen.getByRole('button', {
      name: /15 de janeiro de 2027/,
    });
    const february = screen.getByRole('button', {
      name: /1 de fevereiro de 2027/,
    });
    expect(december.closest('.agenda-month-day')).toHaveAttribute(
      'data-outside',
      'true',
    );
    expect(february.closest('.agenda-month-day')).toHaveAttribute(
      'data-outside',
      'true',
    );
    expect(january.closest('.agenda-month-day')).toHaveAttribute(
      'data-outside',
      'false',
    );
    expect(january).toHaveAttribute('aria-current', 'date');
    expect(screen.getByText('dez.')).toBeInTheDocument();
    expect(screen.getByText('fev.')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Revisão de dezembro/ }),
    ).toBeInTheDocument();
    fireEvent.click(december);
    expect(dateKey(create.mock.calls[0][0])).toBe('2026-12-28');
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

import { EventType } from './event-type.enum';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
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
            tipo_evento: EventType.REUNIAO,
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
    expect(screen.queryByText('dez.')).not.toBeInTheDocument();
    expect(screen.queryByText('fev.')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Revisão de dezembro/ }),
    ).toBeInTheDocument();
    fireEvent.click(december);
    expect(dateKey(create.mock.calls[0][0])).toBe('2026-12-28');
  });

  it('avança e retorna sete dias na semana, e um mês no modo mensal', async () => {
    const user = userEvent.setup();
    render(<CalendarContainer />);
    await screen.findByRole('region', { name: 'Calendário semanal' });
    const firstWeek = vi
      .mocked(fetchCalendarEvents)
      .mock.calls.slice(-1)[0]![0];
    await user.click(screen.getByRole('button', { name: 'Próxima semana' }));
    await screen.findByRole('region', { name: 'Calendário semanal' });
    const nextWeek = vi.mocked(fetchCalendarEvents).mock.calls.slice(-1)[0]![0];
    const expectedWeek = new Date(firstWeek);
    expectedWeek.setDate(expectedWeek.getDate() + 7);
    expect(dateKey(nextWeek)).toBe(dateKey(expectedWeek));
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }));
    await screen.findByRole('region', { name: 'Calendário semanal' });
    expect(document.querySelector('.agenda-day-heading time')).toHaveAttribute(
      'datetime',
      dateKey(firstWeek),
    );
    await user.click(screen.getByRole('button', { name: 'Semana' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Mês' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    const currentTitle = screen.getByRole('heading', { level: 2 }).textContent;
    const currentMonth = new Date();
    const nextMonth = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + 1,
      1,
    );
    const label = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(nextMonth);
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    expect(
      screen
        .getByRole('heading', { level: 2 })
        .textContent?.toLocaleLowerCase('pt-BR'),
    ).toBe(label);
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    const followingMonth = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + 2,
      1,
    );
    expect(
      screen
        .getByRole('heading', { level: 2 })
        .textContent?.toLocaleLowerCase('pt-BR'),
    ).toBe(
      new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
      }).format(followingMonth),
    );
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      currentTitle!,
    );
    expect(
      screen.queryByRole('button', { name: 'Hoje' }),
    ).not.toBeInTheDocument();
  });

  it('mostra ícones próprios e envia o tipo escolhido no cadastro', async () => {
    const user = userEvent.setup(),
      save = vi.fn().mockResolvedValue(undefined);
    render(
      <AgendaEventForm
        date={new Date(2026, 10, 24)}
        onSave={save}
        onClose={vi.fn()}
      />,
    );
    await user.type(screen.getByLabelText('Título'), 'Perícia técnica');
    await user.click(screen.getByRole('button', { name: 'Tipo: Compromisso' }));
    const hearing = screen.getByRole('menuitemradio', { name: 'Audiência' });
    const expertise = screen.getByRole('menuitemradio', { name: 'Perícia' });
    expect(hearing.querySelector('svg')?.innerHTML).not.toBe(
      expertise.querySelector('svg')?.innerHTML,
    );
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(11);
    await user.keyboard('{End}');
    expect(
      screen.getByRole('menuitemradio', { name: 'Ausência' }),
    ).toHaveFocus();
    expect(
      screen.queryByRole('menuitemradio', { name: 'Prazo processual' }),
    ).not.toBeInTheDocument();
    await user.click(expertise);
    expect(
      screen.getByRole('button', { name: 'Tipo: Perícia' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo_evento: EventType.PERICIA,
          titulo: 'Perícia técnica',
        }),
      ),
    );
  });

  it('volta para a semana atual ao abrir semana a partir do mês atual', async () => {
    const user = userEvent.setup();
    render(<CalendarContainer />);
    await screen.findByRole('region', { name: 'Calendário semanal' });
    await user.click(screen.getByRole('button', { name: 'Semana' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Mês' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    // Voltar de outro mês deixa a âncora no dia 1, reproduzindo a regressão.
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }));
    await screen.findByRole('region', { name: 'Calendário mensal' });
    await user.click(screen.getByRole('button', { name: 'Mês' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Semana' }));
    const week = await screen.findByRole('region', {
      name: 'Calendário semanal',
    });
    expect(
      week.querySelectorAll('.agenda-day-heading[aria-current="date"]'),
    ).toHaveLength(1);
    expect(
      week.querySelector('.agenda-day-heading[aria-current="date"] strong'),
    ).toHaveTextContent(String(new Date().getDate()));
    expect(
      week.querySelectorAll('.agenda-day-column[data-today="true"]'),
    ).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: 'Hoje' }),
    ).not.toBeInTheDocument();
  });

  it('não marca outro dia como atual ao navegar para uma semana diferente', () => {
    const days = visibleDays(new Date(2026, 10, 1), 'week');
    const result = render(
      <AgendaWeek days={days} events={[]} today={new Date(2026, 10, 30)} />,
    );
    expect(
      result.container.querySelector('[aria-current="date"]'),
    ).not.toBeInTheDocument();
    expect(
      result.container.querySelector('.agenda-day-column[data-today="true"]'),
    ).not.toBeInTheDocument();
  });

  it('uniformiza as cores de outros meses, inclusive quando hoje aparece entre os dias adjacentes', () => {
    const date = new Date(2026, 9, 15);
    const { container } = render(
      <AgendaMonth
        days={visibleDays(date, 'month')}
        events={[]}
        date={date}
        today={new Date(2026, 10, 1)}
        onCreate={vi.fn()}
      />,
    );
    expect(
      container.querySelector('.agenda-month-day[data-outside="true"]'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('.agenda-month-day[data-today="true"]'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('.agenda-adjacent-month'),
    ).not.toBeInTheDocument();
  });

  it('separa dia todo acima dos horários sem reduzir a largura dos compromissos', () => {
    const day = new Date(2026, 10, 24);
    const allDay = {
      tipo_evento: EventType.PRAZO_PROCESSUAL,
      dia_inteiro: true,
      data_inicio: new Date(2026, 10, 24).toISOString(),
      data_fim: new Date(2026, 10, 25).toISOString(),
    };
    const { container } = render(
      <AgendaWeek
        days={[day]}
        today={day}
        events={[
          { ...allDay, id: 'a', titulo: 'Contestação' },
          { ...allDay, id: 'b', titulo: 'Réplica' },
          {
            id: 'timed',
            titulo: 'Reunião',
            tipo_evento: EventType.REUNIAO,
            dia_inteiro: false,
            data_inicio: new Date(2026, 10, 24, 10).toISOString(),
            data_fim: new Date(2026, 10, 24, 11).toISOString(),
          },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: /Eventos de/ });
    const strip = screen.getByRole('group', { name: 'Eventos de dia todo' });
    expect(strip).toContainElement(list);
    expect(list.closest('.agenda-week-body')).toBeNull();
    expect(strip.nextElementSibling).toHaveClass('agenda-week-body');
    expect(container.querySelector('.agenda-event')).toHaveStyle({
      width: 'calc(100% - 8px)',
      left: 'calc(0% + 4px)',
    });
    expect(
      screen.getByRole('button', { name: 'Contestação, dia todo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Réplica, dia todo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Reunião,/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Dia inteiro')).not.toBeInTheDocument();
  });

  it('desenha a grade imediatamente enquanto a resposta da API está pendente', () => {
    vi.mocked(fetchCalendarEvents).mockReturnValueOnce(new Promise(() => {}));
    render(<CalendarContainer />);
    expect(
      screen.getByRole('region', { name: 'Calendário semanal' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Atualizando calendário',
    );
  });

  it('abre detalhes flutuantes com a categoria e devolve foco ao evento', async () => {
    const user = userEvent.setup();
    render(
      <AgendaWeek
        days={[new Date(2026, 10, 24)]}
        today={new Date(2026, 10, 24)}
        events={[
          {
            id: 'event',
            titulo: 'Audiência de conciliação',
            tipo_evento: EventType.AUDIENCIA,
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
      screen
        .getByRole('heading', { name: 'Audiência de conciliação' })
        .parentElement?.querySelector('svg'),
    ).toBeInTheDocument();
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
    expect(
      await screen.findByText('Nenhum evento neste período.'),
    ).toBeInTheDocument();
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

it('mantém os ícones de categoria apenas nos detalhes, sem alterar os blocos da grade', async () => {
  const user = userEvent.setup();
  const day = new Date(2026, 10, 24);
  const item = {
    id: 'no-grid-icon',
    titulo: 'Audiência de instrução',
    tipo_evento: EventType.AUDIENCIA,
    dia_inteiro: false,
    data_inicio: new Date(2026, 10, 24, 9).toISOString(),
    data_fim: new Date(2026, 10, 24, 10).toISOString(),
  };
  const { container, unmount } = render(
    <AgendaWeek days={[day]} events={[item]} today={day} />,
  );
  const trigger = screen.getByRole('button', {
    name: /^Audiência de instrução,/,
  });
  expect(trigger.querySelector('svg')).toBeNull();
  expect(
    container.querySelector('.agenda-week')?.getAttribute('style'),
  ).toBeNull();
  await user.click(trigger);
  expect(
    screen
      .getByRole('heading', { name: item.titulo })
      .parentElement?.querySelector('svg'),
  ).toBeInTheDocument();
  unmount();
  render(
    <AgendaMonth
      days={visibleDays(day, 'month')}
      events={[item]}
      date={day}
      today={day}
      onCreate={vi.fn()}
    />,
  );
  expect(
    screen
      .getByRole('button', { name: /Audiência de instrução/ })
      .querySelector('svg'),
  ).toBeNull();
});

it('limita a faixa de dia todo e mantém descrições e ícones apenas no detalhe', async () => {
  const user = userEvent.setup();
  const day = new Date(2026, 10, 24);
  const items = Array.from({ length: 6 }, (_, index) => ({
    id: `all-${index}`,
    titulo: `Atividade ${index}`,
    tipo_evento: EventType.TRABALHO_INTERNO,
    descricao: 'Descrição completa somente no detalhe',
    dia_inteiro: true,
    data_inicio: day.toISOString(),
    data_fim: new Date(2026, 10, 25).toISOString(),
  }));
  render(<AgendaWeek days={[day]} today={day} events={items} />);
  expect(
    screen.getByRole('group', { name: 'Eventos de dia todo' }),
  ).toHaveStyle({ height: '56px' });
  expect(
    screen.getAllByRole('button', { name: /Atividade .*dia todo/ }),
  ).toHaveLength(6);
  expect(screen.queryByText(items[0].descricao)).not.toBeInTheDocument();
  const trigger = screen.getByRole('button', { name: 'Atividade 0, dia todo' });
  expect(trigger.querySelector('svg')).toBeNull();
  await user.click(trigger);
  expect(screen.getByText(items[0].descricao)).toBeInTheDocument();
  expect(
    screen
      .getByRole('heading', { name: 'Atividade 0' })
      .parentElement?.querySelector('svg'),
  ).toBeInTheDocument();
});

it('mantém conflitos na largura inteira e permite abrir cada evento sem removê-los', async () => {
  const user = userEvent.setup();
  const day = new Date(2026, 10, 24);
  const item = {
    tipo_evento: EventType.REUNIAO,
    dia_inteiro: false,
    data_inicio: new Date(2026, 10, 24, 9).toISOString(),
    data_fim: new Date(2026, 10, 24, 10).toISOString(),
  };
  const { container } = render(
    <AgendaWeek
      days={[day]}
      today={day}
      events={[
        { ...item, id: 'a', titulo: 'Reunião Alfa' },
        { ...item, id: 'b', titulo: 'Reunião Beta' },
      ]}
    />,
  );
  expect(
    screen.queryByRole('group', { name: 'Eventos de dia todo' }),
  ).not.toBeInTheDocument();
  const cards = container.querySelectorAll('.agenda-event');
  expect(cards).toHaveLength(1);
  expect(cards[0]).toHaveStyle({ width: 'calc(100% - 8px)', left: '4px' });
  expect(cards[0].querySelector('svg')).toBeNull();
  expect(cards[0]).toHaveTextContent('+1 evento');
  await user.click(
    screen.getByRole('button', { name: /2 eventos simultâneos/ }),
  );
  expect(
    screen.getByRole('dialog', { name: 'Eventos simultâneos' }),
  ).toBeInTheDocument();
  expect(
    within(
      screen.getByRole('dialog', { name: 'Eventos simultâneos' }),
    ).getByRole('button', { name: /Reunião Alfa/ }),
  ).toBeInTheDocument();
  await user.click(
    within(
      screen.getByRole('dialog', { name: 'Eventos simultâneos' }),
    ).getByRole('button', { name: /Reunião Beta/ }),
  );
  expect(
    screen.getByRole('heading', { name: 'Reunião Beta' }),
  ).toBeInTheDocument();
});

it('resume conflitos curtos com uma contagem e preserva todos os eventos na lista', async () => {
  const user = userEvent.setup();
  const day = new Date(2026, 10, 24);
  const item = {
    tipo_evento: EventType.REUNIAO,
    dia_inteiro: false,
    data_inicio: new Date(2026, 10, 24, 9).toISOString(),
    data_fim: new Date(2026, 10, 24, 9, 15).toISOString(),
  };
  render(
    <AgendaWeek
      days={[day]}
      today={day}
      events={Array.from({ length: 5 }, (_, n) => ({
        ...item,
        id: String(n),
        titulo: `Evento ${n}`,
      }))}
    />,
  );
  const summary = screen.getByRole('button', { name: /5 eventos simultâneos/ });
  expect(summary).toHaveTextContent('5 eventos');
  await user.click(summary);
  expect(
    screen.getAllByRole('button', { name: /09:00 – 09:15 Evento/ }),
  ).toHaveLength(5);
});

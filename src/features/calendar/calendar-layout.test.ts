import { EventType } from './event-type.enum';
import { describe, it, expect } from 'vitest';
import {
  layoutDay,
  weekHours,
  weekDayWidth,
  ALL_DAY_COLUMN_WIDTH,
} from './calendar-layout';
import { dateKey, visibleDays, occursOn, shiftPeriod } from './calendar-dates';
import type { AgendaEvent } from './calendar-api.types';
const day = new Date(2026, 10, 24);
function event(
  id: string,
  hour: number,
  minute: number,
  duration: number,
): AgendaEvent {
  const start = new Date(2026, 10, 24, hour, minute);
  return {
    id,
    titulo: id,
    tipo_evento: EventType.REUNIAO,
    dia_inteiro: false,
    data_inicio: start.toISOString(),
    data_fim: new Date(+start + duration * 60000).toISOString(),
  };
}
describe('Geometria e datas da agenda', () => {
  it('preserva minutos e duração de eventos curtos e longos', () => {
    const items = layoutDay(
      [event('curto', 9, 7, 5), event('longo', 10, 15, 195)],
      day,
    );
    expect(items[0]).toMatchObject({ start: 547, end: 552, height: 20 });
    expect(items[1]).toMatchObject({ start: 615, end: 810, height: 195 });
  });
  it('separa colisões incluindo a altura mínima e reutiliza colunas livres', () => {
    const items = layoutDay(
      [
        event('a', 9, 0, 60),
        event('b', 9, 10, 5),
        event('c', 9, 25, 5),
        event('d', 11, 0, 60),
      ],
      day,
    );
    expect(items.slice(0, 3).map((item) => item.columns)).toEqual([3, 3, 3]);
    expect(items.slice(0, 3).map((item) => item.lane)).toEqual([0, 1, 2]);
    expect(items[3].columns).toBe(1);
  });
  it('segmenta eventos que cruzam a meia-noite sem criar um dia extra no término', () => {
    const overnight = event('noturno', 23, 30, 90);
    expect(layoutDay([overnight], day)[0]).toMatchObject({
      start: 1410,
      end: 1440,
    });
    expect(layoutDay([overnight], new Date(2026, 10, 25))[0]).toMatchObject({
      start: 0,
      end: 60,
    });
    expect(
      occursOn(event('ate-meia-noite', 23, 0, 60), new Date(2026, 10, 25)),
    ).toBe(false);
    expect(weekHours([overnight], [day])).toEqual({ start: 480, end: 1440 });
  });
  it('inclui domingo, meses adjacentes e navega janeiro sem pular fevereiro', () => {
    const week = visibleDays(new Date(2026, 10, 29), 'week');
    expect(week.map(dateKey)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ]);
    const month = visibleDays(new Date(2026, 10, 29), 'month');
    expect(month).toHaveLength(42);
    expect(month[0].getDay()).toBe(1);
    expect(dateKey(shiftPeriod(new Date(2026, 0, 31), 'month', 1))).toBe(
      '2026-02-01',
    );
  });
});

describe('Largura legível das colunas semanais', () => {
  it('reserva espaço para dia todo sem dividir novamente a largura das faixas de horário', () => {
    const timed = layoutDay([event('a', 9, 0, 60), event('b', 9, 0, 60)], day);
    const width = weekDayWidth(timed, true);
    expect(
      (width - ALL_DAY_COLUMN_WIDTH) / timed[0].columns,
    ).toBeGreaterThanOrEqual(112);
    expect(
      weekDayWidth(timed, false) / timed[0].columns,
    ).toBeGreaterThanOrEqual(112);
    expect(weekDayWidth([], true)).toBeGreaterThanOrEqual(136);
  });
  it('usa a concorrência máxima em vez do total de eventos do dia', () => {
    const sequential = layoutDay(
      [event('a', 9, 0, 60), event('b', 10, 0, 60)],
      day,
    );
    expect(weekDayWidth(sequential, false)).toBe(136);
  });
});

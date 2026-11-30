import { describe, expect, it } from 'vitest';
import {
  EventType,
  eventTypeDefinitions,
  type ManualEventType,
} from './event-type.enum';
import { manualEventTypes, isManualEventType } from './event-types';
import { calendarEventSchema } from './calendar-api.types';
import { eventFormValues } from './event-form-values';
describe('Contrato de tipos e formulário de eventos', () => {
  it('usa a enum fechada, preserva o alias de leitura e exclui prazos do cadastro manual', () => {
    expect(eventTypeDefinitions.map((type) => type.value)).toEqual(
      Object.values(EventType),
    );
    expect(manualEventTypes).toHaveLength(11);
    expect(isManualEventType(EventType.PRAZO_PROCESSUAL)).toBe(false);
    const payload = {
      id: 'one',
      titulo: 'Evento',
      tipo_evento: 'PRAZO',
      data_inicio: '2026-11-30T12:00:00Z',
      data_fim: '2026-11-30T13:00:00Z',
      dia_inteiro: false,
    };
    expect(calendarEventSchema.parse(payload).tipo_evento).toBe(
      EventType.PRAZO_PROCESSUAL,
    );
    expect(
      calendarEventSchema.safeParse({ ...payload, tipo_evento: 'INVALIDO' })
        .success,
    ).toBe(false);
    const example: ManualEventType = EventType.REUNIAO;
    expect(isManualEventType(example)).toBe(true);
  });
  it('preenche o término civil corretamente em eventos de dia todo com fim exclusivo', () => {
    const event = {
      id: 'one',
      titulo: 'Evento',
      tipo_evento: EventType.AUSENCIA,
      data_inicio: new Date(2026, 10, 30).toISOString(),
      data_fim: new Date(2026, 11, 1).toISOString(),
      dia_inteiro: true,
    };
    expect(eventFormValues(new Date(), event)).toMatchObject({
      startDate: '2026-11-30',
      endDate: '2026-11-30',
    });
  });
});

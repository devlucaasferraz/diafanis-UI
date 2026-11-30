import { z } from 'zod';
export const calendarEventSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  descricao: z.string().nullish(),
  tipo_evento: z.string(),
  data_inicio: z.string().datetime({ offset: true }),
  data_fim: z.string().datetime({ offset: true }),
  dia_inteiro: z.boolean(),
  responsavel: z.string().nullish(),
  processo: z.string().nullish(),
  prazo_id: z.string().nullish(),
  prazo_status: z.string().nullish(),
});
export type AgendaEvent = z.infer<typeof calendarEventSchema>;
export type EventInput = Pick<
  AgendaEvent,
  | 'titulo'
  | 'descricao'
  | 'tipo_evento'
  | 'data_inicio'
  | 'data_fim'
  | 'dia_inteiro'
>;
export type CalendarView = 'week' | 'month';
export const eventTypeLabels: Record<string, string> = {
  AUDIENCIA: 'Audiência',
  REUNIAO: 'Reunião',
  COMPROMISSO: 'Compromisso',
  PRAZO_PROCESSUAL: 'Prazo processual',
  PRAZO: 'Prazo',
};
export function eventTypeLabel(type: string) {
  return eventTypeLabels[type] || type;
}

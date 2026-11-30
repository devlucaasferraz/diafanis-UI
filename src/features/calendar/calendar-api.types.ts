import { z } from 'zod';
import { EventType } from './event-type.enum';
export const calendarEventSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  descricao: z.string().nullish(),
  tipo_evento: z.preprocess(
    (value) => (value === 'PRAZO' ? EventType.PRAZO_PROCESSUAL : value),
    z.nativeEnum(EventType),
  ),
  data_inicio: z.string().datetime({ offset: true }),
  data_fim: z.string().datetime({ offset: true }),
  dia_inteiro: z.boolean(),
  responsavel: z.string().nullish(),
  processo: z.string().nullish(),
  prazo_id: z.string().nullish(),
  responsavel_nome: z.string().nullish(),
  processo_numero: z.string().nullish(),
  cliente_nome: z.string().nullish(),
  pode_editar: z.boolean().optional(),
  pode_excluir: z.boolean().optional(),
  prazo_detalhes: z
    .object({
      titulo: z.string(),
      comarca: z.string(),
      data_intimacao: z.string(),
      quantidade_dias: z.number(),
      tipo_contagem: z.string(),
      tipo_contagem_label: z.string(),
      status: z.string(),
      status_label: z.string(),
    })
    .nullish(),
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

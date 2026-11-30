// Gerado por: python manage.py export_event_types --format typescript
// Fonte canônica: core.enums.TipoEvento. Não editar manualmente.
export enum EventType {
  COMPROMISSO = 'COMPROMISSO',
  ATENDIMENTO = 'ATENDIMENTO',
  REUNIAO = 'REUNIAO',
  AUDIENCIA = 'AUDIENCIA',
  CONCILIACAO_MEDIACAO = 'CONCILIACAO_MEDIACAO',
  DILIGENCIA = 'DILIGENCIA',
  PERICIA = 'PERICIA',
  SESSAO_JULGAMENTO = 'SESSAO_JULGAMENTO',
  SUSTENTACAO_ORAL = 'SUSTENTACAO_ORAL',
  TRABALHO_INTERNO = 'TRABALHO_INTERNO',
  AUSENCIA = 'AUSENCIA',
  PRAZO_PROCESSUAL = 'PRAZO_PROCESSUAL',
}

export const eventTypeDefinitions = [
  { value: EventType.COMPROMISSO, label: 'Compromisso', manual: true },
  { value: EventType.ATENDIMENTO, label: 'Atendimento', manual: true },
  { value: EventType.REUNIAO, label: 'Reunião', manual: true },
  { value: EventType.AUDIENCIA, label: 'Audiência', manual: true },
  {
    value: EventType.CONCILIACAO_MEDIACAO,
    label: 'Conciliação / mediação',
    manual: true,
  },
  { value: EventType.DILIGENCIA, label: 'Diligência', manual: true },
  { value: EventType.PERICIA, label: 'Perícia', manual: true },
  {
    value: EventType.SESSAO_JULGAMENTO,
    label: 'Sessão de julgamento',
    manual: true,
  },
  {
    value: EventType.SUSTENTACAO_ORAL,
    label: 'Sustentação oral',
    manual: true,
  },
  {
    value: EventType.TRABALHO_INTERNO,
    label: 'Trabalho interno',
    manual: true,
  },
  { value: EventType.AUSENCIA, label: 'Ausência', manual: true },
  {
    value: EventType.PRAZO_PROCESSUAL,
    label: 'Prazo processual',
    manual: false,
  },
] as const;

export type ManualEventType = Extract<
  (typeof eventTypeDefinitions)[number],
  { readonly manual: true }
>['value'];

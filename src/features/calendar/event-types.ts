export const manualEventTypes = [
  { value: 'COMPROMISSO', label: 'Compromisso' },
  { value: 'ATENDIMENTO', label: 'Atendimento' },
  { value: 'REUNIAO', label: 'Reunião' },
  { value: 'AUDIENCIA', label: 'Audiência' },
  { value: 'CONCILIACAO_MEDIACAO', label: 'Conciliação / mediação' },
  { value: 'DILIGENCIA', label: 'Diligência' },
  { value: 'PERICIA', label: 'Perícia' },
  { value: 'SESSAO_JULGAMENTO', label: 'Sessão de julgamento' },
  { value: 'SUSTENTACAO_ORAL', label: 'Sustentação oral' },
  { value: 'TRABALHO_INTERNO', label: 'Trabalho interno' },
  { value: 'AUSENCIA', label: 'Ausência' },
] as const;
export type ManualEventType = (typeof manualEventTypes)[number]['value'];
export const eventTypeLabels: Record<string, string> = {
  ...Object.fromEntries(
    manualEventTypes.map((type) => [type.value, type.label]),
  ),
  PRAZO_PROCESSUAL: 'Prazo processual',
  PRAZO: 'Prazo',
};
export function eventTypeLabel(type: string) {
  return eventTypeLabels[type] || type;
}
export function isManualEventType(value: string): value is ManualEventType {
  return manualEventTypes.some((type) => type.value === value);
}

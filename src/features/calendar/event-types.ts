import {
  EventType,
  eventTypeDefinitions,
  type ManualEventType,
} from './event-type.enum';
export { EventType, type ManualEventType } from './event-type.enum';
type Definition = (typeof eventTypeDefinitions)[number];
export const manualEventTypes = eventTypeDefinitions.filter(
  (type): type is Extract<Definition, { readonly manual: true }> => type.manual,
);
export const eventTypeLabels: Record<EventType, string> = Object.fromEntries(
  eventTypeDefinitions.map((type) => [type.value, type.label]),
) as Record<EventType, string>;
export function eventTypeLabel(type: string) {
  return Object.prototype.hasOwnProperty.call(eventTypeLabels, type)
    ? eventTypeLabels[type as EventType]
    : type;
}
export function isManualEventType(value: string): value is ManualEventType {
  return manualEventTypes.some((type) => type.value === value);
}

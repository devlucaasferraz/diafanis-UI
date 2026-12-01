import { normalizeClientPhone } from '@/features/clients/utils';
import type { ClientRecipient } from './types';

export const messagePresets = [
  { id: 'birthday', label: 'Aniversário' },
  { id: 'hearing', label: 'Audiência' },
  { id: 'special', label: 'Data especial' },
] as const;
export type PresetId = typeof messagePresets[number]['id'];

export function presetMessage(preset: PresetId, name: string) {
  if (preset === 'birthday') return `Olá, ${name}! Feliz aniversário! Desejamos saúde e muitas conquistas neste novo ciclo. Um abraço da nossa equipe.`;
  if (preset === 'hearing') return `Olá, ${name}! Estamos entrando em contato sobre sua audiência. Podemos confirmar os detalhes e esclarecer suas dúvidas?`;
  return `Olá, ${name}! Nossa equipe deseja um ótimo dia. Conte conosco sempre que precisar.`;
}

export function isBirthdayToday(client: ClientRecipient, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  return Boolean(client.birthDate) && client.birthDate.slice(5, 10) ===
    `${today.find(part => part.type === 'month')?.value}-${today.find(part => part.type === 'day')?.value}`;
}

export function relationshipWhatsAppUrl(phone: string | undefined, text: string): string | null {
  const normalized = normalizeClientPhone(phone);
  if (!normalized || !text.trim()) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text.trim())}`;
}

import { z } from 'zod';
import { apiFetch, parseApiError } from '@/shared/api-client';

const notificationSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  texto: z.string(),
  lida: z.boolean(),
});

const triageHelpSchema = z.object({
  id: z.string(),
  cliente: z.object({
    nome: z.string(),
  }),
  area_motivo: z.string().optional().default(''),
  alerta_dificuldade: z.string().nullish(),
  bot_pausado: z.boolean().optional().default(false),
});

export type Notification = z.infer<typeof notificationSchema>;

export interface TriageHelpAlert {
  id: string;
  clientName: string;
  message: string;
}

export async function fetchNotifications(userId: string, signal: AbortSignal) {
  const response = await apiFetch(
    `/api/notificacoes/?rcp=${encodeURIComponent(userId)}`,
    { signal }
  );
  if (!response.ok) throw await parseApiError(response);
  const data = await response.json();
  const parsed = notificationSchema
    .array()
    .safeParse(Array.isArray(data) ? data : data?.results);
  if (!parsed.success) {
    throw new Error('Não foi possível interpretar as notificações.');
  }
  return parsed.data;
}

export async function fetchTriageHelpAlerts(
  signal: AbortSignal
): Promise<TriageHelpAlert[]> {
  const response = await apiFetch(
    '/api/triagens/?status=INTERVENCAO_MANUAL&arquivado=false',
    { signal }
  );
  if (!response.ok) throw await parseApiError(response);
  const data = await response.json();
  const parsed = triageHelpSchema
    .array()
    .safeParse(Array.isArray(data) ? data : data?.results);
  if (!parsed.success) return [];
  return parsed.data
    .filter((item) => !item.bot_pausado)
    .map((item) => ({
      id: item.id,
      clientName: item.cliente.nome,
      message:
        item.alerta_dificuldade?.trim() ||
        `Solicitou atendimento à equipe${item.area_motivo ? ` · ${item.area_motivo}` : ''}.`,
    }));
}

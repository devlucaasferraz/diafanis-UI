import { z } from 'zod';
import { apiFetch, parseApiError } from '@/shared/api-client';
const notificationSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  texto: z.string(),
  lida: z.boolean(),
});
export type Notification = z.infer<typeof notificationSchema>;
export async function fetchNotifications(userId: string, signal: AbortSignal) {
  const response = await apiFetch(
    `/api/notificacoes/?rcp=${encodeURIComponent(userId)}`,
    { signal },
  );
  if (!response.ok) throw await parseApiError(response);
  const data = await response.json();
  const parsed = notificationSchema.array().safeParse(Array.isArray(data) ? data : data?.results);
  if (!parsed.success) throw new Error('Não foi possível interpretar as notificações.');
  return parsed.data;
}

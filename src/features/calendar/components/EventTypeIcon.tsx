import type { IconType } from 'react-icons';
import { Scale } from 'lucide-react';
import {
  IoCalendarOutline,
  IoPersonOutline,
  IoPeopleOutline,
  IoChatbubblesOutline,
  IoLocationOutline,
  IoSearchOutline,
  IoBusinessOutline,
  IoMicOutline,
  IoDocumentTextOutline,
  IoRemoveCircleOutline,
  IoTimerOutline,
  IoHelpCircleOutline,
} from 'react-icons/io5';
import type { ManualEventType } from '../event-types';
const icons: Record<ManualEventType | 'PRAZO_PROCESSUAL' | 'PRAZO', IconType> =
  {
    COMPROMISSO: IoCalendarOutline,
    ATENDIMENTO: IoPersonOutline,
    REUNIAO: IoPeopleOutline,
    AUDIENCIA: Scale,
    CONCILIACAO_MEDIACAO: IoChatbubblesOutline,
    DILIGENCIA: IoLocationOutline,
    PERICIA: IoSearchOutline,
    SESSAO_JULGAMENTO: IoBusinessOutline,
    SUSTENTACAO_ORAL: IoMicOutline,
    TRABALHO_INTERNO: IoDocumentTextOutline,
    AUSENCIA: IoRemoveCircleOutline,
    PRAZO_PROCESSUAL: IoTimerOutline,
    PRAZO: IoTimerOutline,
  };
export function EventTypeIcon({
  type,
  size = 20,
}: {
  type: string;
  size?: number;
}) {
  const Icon = Object.prototype.hasOwnProperty.call(icons, type)
    ? icons[type as keyof typeof icons]
    : IoHelpCircleOutline;
  return (
    <Icon
      size={size}
      {...(Icon === Scale ? { strokeWidth: 1.5 } : {})}
      aria-hidden="true"
    />
  );
}

import {
  IoGridOutline,
  IoCalendarOutline,
  IoTimerOutline,
  IoFolderOutline,
  IoIdCardOutline,
  IoWalletOutline,
  IoPeopleOutline,
  IoChatbubblesOutline,
} from 'react-icons/io5';
import type { AuthContextValue } from '@/features/auth/AuthContext';
const items = [
  { label: 'Visão geral', to: '/dashboard', icon: IoGridOutline },
  { label: 'Calendário', to: '/calendar', icon: IoCalendarOutline },
  { label: 'Prazos', to: '/deadlines', icon: IoTimerOutline },
  { label: 'Atendimento', to: '/triage', icon: IoFolderOutline },
  { label: 'Clientes', to: '/clients', icon: IoPeopleOutline },
  { label: 'Relacionamento', to: '/messages', icon: IoChatbubblesOutline },
  {
    label: 'Financeiro',
    to: '/financial',
    icon: IoWalletOutline,
    financial: true,
  },
  { label: 'Equipe', to: '/equipe', icon: IoIdCardOutline, team: true },
];
export function getNavigation(
  auth: Pick<AuthContextValue, 'canAccessFinancial' | 'canManageTeam'>,
) {
  return items.filter(
    (item) =>
      (!item.financial || auth.canAccessFinancial) &&
      (!item.team || auth.canManageTeam),
  );
}
export function getPageTitle(path: string) {
  return items.find((item) => path.startsWith(item.to))?.label ?? 'Diafanís';
}

export function getOrganizationName(
  auth: Pick<AuthContextValue, 'isAdmin' | 'escritorio'>,
) {
  return auth.isAdmin ? 'Diafanís' : auth.escritorio?.nome || 'Organização';
}

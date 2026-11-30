import * as React from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  IoPersonOutline,
  IoOptionsOutline,
  IoLogOutOutline,
} from 'react-icons/io5';
import { useAuth } from '@/features/auth/AuthContext';
import { USER_ROLE_LABELS } from '@/features/auth/types';
import { Avatar, AvatarFallback } from '@/features/ui/avatar';
import { Button } from '@/features/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/features/ui/dropdown-menu';
import { initials } from '@/shared/initials';
import { getOrganizationName } from './navigation';
export function AccountMenu() {
  const auth = useAuth();
  const { user, logout } = auth;
  const organizationName = getOrganizationName(auth);
  const navigate = useNavigate();
  const [error, setError] = React.useState('');
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="prisma-account"
            aria-label="Menu da conta"
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback>{initials(user?.nome || '')}</AvatarFallback>
            </Avatar>
            <span>{user?.nome}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="prisma-theme prisma-menu prisma-account-menu"
          align="end"
          sideOffset={16}
        >
          <div className="prisma-account-info">
            <p>{user?.nome}</p>
            <small>
              {user && USER_ROLE_LABELS[user.role]}
              {` · ${organizationName}`}
            </small>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled>
            <IoPersonOutline />
            Meu perfil
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <IoOptionsOutline />
            Configurações
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setError('');
              void logout()
                .then(() => navigate({ to: '/login' }))
                .catch(() =>
                  setError(
                    'Não foi possível encerrar a sessão. Tente novamente.',
                  ),
                );
            }}
          >
            <IoLogOutOutline />
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && (
        <span role="alert" className="prisma-session-error">
          {error}
        </span>
      )}
    </div>
  );
}

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@/app/App';
import { AuthProvider } from '@/features/auth/AuthContext';
import type { AuthUser } from '@/features/auth/types';
import type { Collaborator, OfficeInvite } from './api';

const gestorUser: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  escritorio_id: '22222222-2222-4222-8222-222222222222',
  escritorio: {
    id: '22222222-2222-4222-8222-222222222222',
    nome: 'Escritório Alfa Advocacia',
    cnpj: '11222333000181',
    ativo: true,
    is_mock: false,
    trial_started_at: '2026-11-29T00:00:00Z',
    trial_expires_at: '2026-12-29T00:00:00Z',
    trial_days_remaining: 30,
    is_trial_expired: false,
    max_colaboradores: 5,
    colaboradores_ativos_count: 2,
  },
  nome: 'Dra. Clara Gestora',
  email: 'gestor.alfa@teste.diafanis.app.br',
  reg_oab: 'OAB/PE 1001',
  role: 'GESTOR',
  is_active: true,
  is_mock: true,
  is_admin: false,
  is_gestor: true,
  permissions: {
    can_access_financial: true,
    can_manage_team: true,
    can_manage_plans: true,
    can_delete_records: true,
  },
  trial_started_at: '2026-11-29T00:00:00Z',
  trial_expires_at: '2026-12-29T00:00:00Z',
  trial_days_remaining: 30,
  is_trial_expired: false,
  last_login_at: '2026-11-29T00:00:00Z',
  created_at: '2026-11-29T00:00:00Z',
};

const initialCollaborators: Collaborator[] = [
  {
    id: gestorUser.id,
    escritorio_id: gestorUser.escritorio_id,
    nome: gestorUser.nome,
    email: gestorUser.email,
    reg_oab: gestorUser.reg_oab,
    role: 'GESTOR',
    is_active: true,
    last_login_at: '2026-11-29T00:00:00Z',
    created_at: '2026-11-29T00:00:00Z',
    updated_at: '2026-11-29T00:00:00Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    escritorio_id: gestorUser.escritorio_id,
    nome: 'Dr. Rafael Advogado',
    email: 'advogado.alfa@teste.diafanis.app.br',
    reg_oab: 'OAB/PE 1002',
    role: 'ADVOGADO',
    is_active: true,
    last_login_at: null,
    created_at: '2026-11-29T00:00:00Z',
    updated_at: '2026-11-29T00:00:00Z',
  },
];

const initialInvites: OfficeInvite[] = [
  {
    id: 'aaaa1111-1111-4111-8111-111111111111',
    escritorio_id: gestorUser.escritorio_id!,
    escritorio_nome: 'Escritório Alfa Advocacia',
    codigo: 'DFN-ADV1-2026',
    role: 'ADVOGADO',
    email_destino: '',
    status: 'DISPONIVEL',
    is_valid: true,
    expires_at: '2026-12-06T00:00:00Z',
    used_at: null,
    used_by_nome: '',
    used_by_email: '',
    revogado: false,
    criado_por_nome: gestorUser.nome,
    created_at: '2026-11-29T00:00:00Z',
  },
];

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Gestão de Equipe (/equipe) e Convites de Uso Único para GESTOR', () => {
  // Fluxo completo com várias operações e digitação no jsdom.
  it('gera e revoga convites travados por perfil, cadastra colaborador e desativa membro', async () => {
    let members = [...initialCollaborators];
    let invites = [...initialInvites];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.includes('/api/auth/me/')) {
        return jsonResponse(gestorUser, 200);
      }
      if (url.includes('/api/auth/convites/') && method === 'GET') {
        return jsonResponse(invites, 200);
      }
      if (url.includes('/api/auth/convites/') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const created: OfficeInvite = {
          id: 'bbbb2222-2222-4222-8222-222222222222',
          escritorio_id: gestorUser.escritorio_id!,
          escritorio_nome: 'Escritório Alfa Advocacia',
          codigo: 'DFN-SEC9-8877',
          role: body.role,
          email_destino: body.email_destino ?? '',
          status: 'DISPONIVEL',
          is_valid: true,
          expires_at: '2026-12-06T00:00:00Z',
          used_at: null,
          used_by_nome: '',
          used_by_email: '',
          revogado: false,
          criado_por_nome: gestorUser.nome,
          created_at: '2026-11-29T00:00:00Z',
        };
        invites = [created, ...invites];
        return jsonResponse(created, 201);
      }
      if (url.includes('/api/auth/convites/') && method === 'DELETE') {
        const targetId = url.split('/convites/')[1]?.replace(/\/$/, '');
        const updated: OfficeInvite = {
          ...invites.find((inv) => inv.id === targetId)!,
          revogado: true,
          status: 'REVOGADO',
          is_valid: false,
        };
        invites = invites.map((inv) => (inv.id === targetId ? updated : inv));
        return jsonResponse(updated, 200);
      }
      if (url.includes('/api/auth/colaboradores/') && method === 'GET') {
        return jsonResponse(members, 200);
      }
      if (url.includes('/api/auth/colaboradores/') && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}'));
        const created: Collaborator = {
          id: '44444444-4444-4444-8444-444444444444',
          escritorio_id: gestorUser.escritorio_id,
          nome: body.nome,
          email: body.email,
          reg_oab: body.reg_oab ?? '',
          role: body.role,
          is_active: true,
          last_login_at: null,
          created_at: '2026-11-29T00:00:00Z',
          updated_at: '2026-11-29T00:00:00Z',
        };
        members = [created, ...members];
        return jsonResponse(created, 201);
      }
      if (url.includes('/api/auth/colaboradores/') && method === 'DELETE') {
        const targetId = url.split('/colaboradores/')[1]?.replace(/\/$/, '');
        const updated = {
          ...members.find((m) => m.id === targetId)!,
          is_active: false,
        };
        members = members.map((m) => (m.id === targetId ? updated : m));
        return jsonResponse(updated, 200);
      }
      return jsonResponse({}, 404);
    });

    const testRouter = createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: ['/equipe'] }),
    });
    render(
      <AuthProvider>
        <RouterProvider router={testRouter} />
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Equipe do escritório' })).toBeInTheDocument();
    expect(await screen.findByText('Dr. Rafael Advogado')).toBeInTheDocument();
    expect(screen.getByText('DFN-ADV1-2026')).toBeInTheDocument();
    expect(screen.getByText('2 / 5')).toBeInTheDocument();

    const user = userEvent.setup();
    // Gera convite único travado para ASSISTENTE + e-mail restrito
    await user.selectOptions(screen.getByLabelText('Perfil autorizado'), 'ASSISTENTE');
    await user.type(screen.getByLabelText('Restringir a e-mail (opcional)'), 'sec@alfa.test');
    await user.click(screen.getByRole('button', { name: 'Gerar código único' }));

    expect(await screen.findByText('DFN-SEC9-8877')).toBeInTheDocument();
    expect(screen.getByText(/Restrito a sec@alfa\.test/i)).toBeInTheDocument();

    // Revoga o convite recém-criado
    const revokeButtons = screen.getAllByRole('button', { name: 'Revogar' });
    await user.click(revokeButtons[0]);
    expect(await screen.findByText(/Convite DFN-SEC9-8877 revogado com sucesso/i)).toBeInTheDocument();

    // Cadastro direto de colaborador
    await user.type(screen.getByLabelText('Nome completo'), 'Camila Rocha');
    await user.type(screen.getByLabelText('E-mail corporativo'), 'camila@alfa.test');
    await user.selectOptions(screen.getByLabelText('Perfil'), 'ASSISTENTE');
    await user.type(screen.getByLabelText('Senha inicial'), 'CamilaPass123');
    await user.click(screen.getByRole('button', { name: 'Cadastrar colaborador' }));

    expect(await screen.findByText('Camila Rocha')).toBeInTheDocument();
    expect(screen.getByText('3 / 5')).toBeInTheDocument();

    const deactivateButtons = screen.getAllByRole('button', { name: 'Desativar' });
    await user.click(deactivateButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('2 / 5')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reativar' })).toBeInTheDocument();
    });
  }, 15000);
});

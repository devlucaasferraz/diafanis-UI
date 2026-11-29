import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { router } from '@/app/App';
import { AuthProvider } from './AuthContext';
import type { AuthSessionResponse, AuthUser } from './types';

vi.mock('./AuthLayout', () => ({
  AuthLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    nome: 'Ana Costa',
    email: 'ana@example.com',
    reg_oab: '',
    role: 'CLIENTE',
    is_active: true,
    is_mock: false,
    is_admin: false,
    trial_started_at: '2026-11-29T00:00:00Z',
    trial_expires_at: '2026-12-29T00:00:00Z',
    trial_days_remaining: 30,
    is_trial_expired: false,
    last_login_at: '2026-11-29T00:00:00Z',
    created_at: '2026-11-29T00:00:00Z',
    ...overrides,
  };
}

function makeSession(overrides: Partial<AuthUser> = {}): AuthSessionResponse {
  return {
    access_token: 'jwt-test-token-7d',
    token_type: 'Bearer',
    expires_at: '2026-12-06T00:00:00Z',
    user: makeUser(overrides),
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockAuthApi(options: {
  meUser?: AuthUser | null;
  loginSession?: AuthSessionResponse;
  registerSession?: AuthSessionResponse;
} = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/api/auth/me/')) {
      return options.meUser
        ? jsonResponse(options.meUser, 200)
        : jsonResponse({ detail: 'Não autenticado.' }, 401);
    }
    if (url.includes('/api/auth/login/')) {
      return jsonResponse(options.loginSession ?? makeSession(), 200);
    }
    if (url.includes('/api/auth/register/')) {
      return jsonResponse(options.registerSession ?? makeSession(), 201);
    }
    if (url.includes('/api/auth/logout/')) {
      return jsonResponse({ detail: 'Sessão encerrada.' }, 200);
    }
    return jsonResponse({}, 404);
  });
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

async function open(path: string, emailStep = true) {
  const testRouter = createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <AuthProvider>
      <RouterProvider router={testRouter} />
    </AuthProvider>
  );
  await screen.findByRole('heading', { level: 1 });
  const user = userEvent.setup();
  if (emailStep && (path === '/login' || path === '/cadastro')) {
    await user.click(screen.getByRole('button', { name: 'Continuar com e-mail' }));
  }
  return user;
}

describe('Fluxos de autenticação JWT (Cookie HttpOnly), Trial 30 dias e Planos', () => {
  it('redireciona rota protegida para /login quando não há sessão em cookie HttpOnly', async () => {
    mockAuthApi({ meUser: null });
    const testRouter = createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: ['/dashboard'] }),
    });
    render(
      <AuthProvider>
        <RouterProvider router={testRouter} />
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { name: 'Boas-vindas ao Diafanís.' })).toBeInTheDocument();
  });

  it('hidrata sessão ativa via cookie HttpOnly (/api/auth/me/) e remove token legado do localStorage', async () => {
    window.localStorage.setItem('diafanis.auth.token', 'legacy-token');
    const fetchSpy = mockAuthApi({ meUser: makeUser() });
    const testRouter = createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: ['/dashboard'] }),
    });
    render(
      <AuthProvider>
        <RouterProvider router={testRouter} />
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
    expect(window.localStorage.getItem('diafanis.auth.token')).toBeNull();
    const meCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/api/auth/me/'));
    expect(meCall?.[1]?.credentials).toBe('include');
    const headers = new Headers(meCall?.[1]?.headers);
    expect(headers.get('X-Requested-With')).toBe('XMLHttpRequest');
  });

  it('começa pela escolha de acesso e permite voltar sem manter a senha', async () => {
    mockAuthApi({ meUser: null });
    const user = await open('/login', false);
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar com e-mail' }));
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Outras formas de acesso' }));
    expect(screen.queryByLabelText('Senha', { exact: true })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar com e-mail' }));
    expect(screen.getByLabelText('Senha', { exact: true })).toHaveValue('');
  });

  it('valida login via API com cookie HttpOnly (sem salvar JWT no localStorage) e abre o dashboard', async () => {
    const fetchSpy = mockAuthApi({ meUser: null, loginSession: makeSession() });
    const user = await open('/login');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveFocus();

    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(screen.getByLabelText('Senha', { exact: true })).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
    expect(window.localStorage.getItem('diafanis.auth.token')).toBeNull();
    const loginCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/api/auth/login/'));
    expect(loginCall?.[1]?.credentials).toBe('include');
  });

  it('redireciona automaticamente para /planos quando o trial de 30 dias expirou', async () => {
    mockAuthApi({
      meUser: null,
      loginSession: makeSession({
        is_trial_expired: true,
        trial_days_remaining: 0,
      }),
    });
    const user = await open('/login');
    await user.type(screen.getByLabelText('E-mail'), 'expirado@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByRole('heading', { name: 'Escolha um plano para retomar seu ambiente.' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Essencial' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Escritório' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Corporativo' })).toBeInTheDocument();
  });

  it('cadastra conta trial de 30 dias via API (cookie HttpOnly) e autentica no dashboard', async () => {
    mockAuthApi({ meUser: null, registerSession: makeSession() });
    const user = await open('/cadastro');
    await user.type(screen.getByLabelText('Seu nome'), 'Ana Costa');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'Outra123');
    await user.click(screen.getByRole('button', { name: 'Iniciar teste de 30 dias' }));
    expect(screen.getByText('As senhas precisam ser iguais.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Confirmar senha'));
    await user.type(screen.getByLabelText('Confirmar senha'), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Iniciar teste de 30 dias' }));

    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
    expect(window.localStorage.getItem('diafanis.auth.token')).toBeNull();
  });

  it('percorre recuperação e redefinição por código PIN de 6 dígitos', async () => {
    mockAuthApi({ meUser: null });
    const user = await open('/login');
    await user.click(screen.getByRole('link', { name: 'Esqueci minha senha' }));
    await screen.findByRole('heading', { name: 'Esqueceu sua senha?' });
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'Recuperar acesso' }));
    expect(screen.getByRole('heading', { name: 'Confira seu e-mail.' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Se houver uma conta com este e-mail, você receberá um código de recuperação.'
      )
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inserir código' }));
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    expect(screen.getByText('Informe os 6 dígitos do código.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    expect(screen.getByText('Código inválido. Confira os 6 dígitos.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Dígito 1 de 6'));
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    await screen.findByRole('heading', { name: 'Redefinir senha.' });
    await user.type(screen.getByLabelText('Nova senha'), 'NovaSenha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'NovaSenha123');
    await user.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
    expect(screen.getByRole('heading', { name: 'Tudo pronto.' })).toBeInTheDocument();
  });

  it.each(['Google', 'Apple', 'Microsoft'])(
    'informa que %s está em breve sem bypass para o dashboard',
    async (provider) => {
      mockAuthApi({ meUser: null });
      const user = await open('/login', false);
      await user.click(screen.getByRole('button', { name: `Continuar com ${provider}` }));
      expect(
        screen.getByRole('heading', { name: `Acesso com ${provider} em breve.` })
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Continuar' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Voltar às opções' }));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Continuar com e-mail' })).toBeInTheDocument()
      );
    }
  );
});

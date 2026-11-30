import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { router } from '@/app/App';
import { AuthProvider } from './AuthContext';
import type { AuthSessionResponse, AuthUser, UserRole } from './types';

vi.mock('./AuthLayout', () => ({
  AuthLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

function makePermissions(role: UserRole) {
  return {
    can_access_financial: role !== 'ASSISTENTE',
    can_manage_team: role === 'ADMIN' || role === 'GESTOR',
    can_manage_plans: role === 'ADMIN' || role === 'GESTOR',
    can_delete_records: role !== 'ASSISTENTE',
  };
}

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  const role: UserRole = overrides.role ?? 'GESTOR';
  const isAdmin = role === 'ADMIN';
  return {
    id: '11111111-1111-4111-8111-111111111111',
    escritorio_id: isAdmin ? null : '22222222-2222-4222-8222-222222222222',
    escritorio: isAdmin
      ? null
      : {
          id: '22222222-2222-4222-8222-222222222222',
          nome: 'Escritório Alfa Advocacia',
          cnpj: null,
          ativo: true,
          is_mock: false,
          trial_started_at: '2026-11-29T00:00:00Z',
          trial_expires_at: '2026-12-29T00:00:00Z',
          trial_days_remaining: overrides.trial_days_remaining ?? 30,
          is_trial_expired: overrides.is_trial_expired ?? false,
          max_colaboradores: 5,
          colaboradores_ativos_count: 1,
        },
    nome: 'Ana Costa',
    email: 'ana@example.com',
    reg_oab: '',
    role,
    is_active: true,
    is_mock: false,
    is_admin: isAdmin,
    is_gestor: role === 'GESTOR',
    permissions: makePermissions(role),
    trial_started_at: isAdmin ? null : '2026-11-29T00:00:00Z',
    trial_expires_at: isAdmin ? null : '2026-12-29T00:00:00Z',
    trial_days_remaining: isAdmin ? null : 30,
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

function emailEndpointResponse(url: string, init?: RequestInit): Response | undefined {
  if (/\/api\/auth\/(email|password-reset)\/start\//.test(url)) {
    return jsonResponse({ challenge_id: '33333333-3333-4333-8333-333333333333', expires_in: 600, resend_after: 60 });
  }
  if (/\/api\/auth\/(email|password-reset)\/confirm\//.test(url)) {
    const payload = JSON.parse(String(init?.body ?? '{}'));
    return payload.code === '123456'
      ? jsonResponse({ verification_token: 'email-proof', expires_in: 600 })
      : jsonResponse({ detail: 'Código inválido. Confira os 6 dígitos.' }, 400);
  }
  if (url.includes('/api/auth/password-reset/complete/')) return jsonResponse({ detail: 'Senha alterada.' });
  return undefined;
}

function mockAuthApi(
  options: {
    meUser?: AuthUser | null;
    loginSession?: AuthSessionResponse;
    registerSession?: AuthSessionResponse;
  } = {}
) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const emailResponse = emailEndpointResponse(url, init);
    if (emailResponse) return emailResponse;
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
    if (url.includes('/api/auth/colaboradores/')) {
      return jsonResponse([], 200);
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

describe('Fluxos de autenticação OAuth (Cookie HttpOnly), Multi-Tenant Escritório e RBAC', () => {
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
    expect(
      await screen.findByRole('heading', { name: 'Boas-vindas ao Diafanís.' })
    ).toBeInTheDocument();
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

  it('valida login via API com cookie HttpOnly e abre o dashboard', async () => {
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

  it('redireciona GESTOR expirado para /planos com copy de contratação', async () => {
    mockAuthApi({
      meUser: null,
      loginSession: makeSession({
        role: 'GESTOR',
        is_trial_expired: true,
        trial_days_remaining: 0,
      }),
    });
    const user = await open('/login');
    await user.type(screen.getByLabelText('E-mail'), 'gestor.exp@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(
      await screen.findByRole('heading', { name: 'Escolha um plano para retomar seu ambiente.' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Essencial' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Escritório' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Corporativo' })).toBeInTheDocument();
  });

  it('redireciona ADVOGADO/ASSISTENTE expirado para /planos orientando contato com gestor', async () => {
    mockAuthApi({
      meUser: makeUser({
        role: 'ADVOGADO',
        is_trial_expired: true,
        trial_days_remaining: 0,
      }),
    });
    const testRouter = createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: ['/dashboard'] }),
    });
    render(
      <AuthProvider>
        <RouterProvider router={testRouter} />
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', {
        name: 'O período de teste do seu escritório foi encerrado.',
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/Solicite ao gestor responsável/)).toBeInTheDocument();
  });

  it('bloqueia /financial e oculta Financeiro e Equipe na UI para ASSISTENTE', async () => {
    mockAuthApi({
      meUser: makeUser({
        nome: 'Camila Assistente',
        role: 'ASSISTENTE',
      }),
    });
    const testRouter = createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: ['/financial'] }),
    });
    render(
      <AuthProvider>
        <RouterProvider router={testRouter} />
      </AuthProvider>
    );

    // Guard redireciona ASSISTENTE de /financial para /dashboard
    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Financeiro' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Equipe' })).not.toBeInTheDocument();
  });

  it('exibe Diafanís como organização de ADMIN na lateral e no menu da conta', async () => {
    mockAuthApi({ meUser: makeUser({ role: 'ADMIN' }) });
    const user = userEvent.setup();
    const testRouter = createRouter({ routeTree: router.routeTree, history: createMemoryHistory({ initialEntries: ['/dashboard'] }) });
    render(<AuthProvider><RouterProvider router={testRouter} /></AuthProvider>);
    await screen.findByRole('heading', { name: 'Visão geral' });
    expect(document.querySelector('.prisma-office')).toHaveAttribute('title', 'Diafanís');
    expect(document.querySelector('.prisma-office')).toHaveTextContent('Diafanís');
    await user.click(screen.getByRole('button', { name: 'Menu da conta' }));
    expect(screen.getByText('Administrador · Diafanís')).toBeInTheDocument();
  });

  it('preserva o ícone nos três modos da sidebar e deixa perfil/configurações indisponíveis', async () => {
    mockAuthApi({ meUser: makeUser() });
    const user = userEvent.setup();
    const testRouter = createRouter({ routeTree: router.routeTree, history: createMemoryHistory({ initialEntries: ['/dashboard'] }) });
    render(<AuthProvider><RouterProvider router={testRouter} /></AuthProvider>);
    await screen.findByRole('heading', { name: 'Visão geral' });
    const toggle = screen.getByRole('button', { name: /^Barra lateral:/ });
    const icon = toggle.querySelector('svg')?.innerHTML;
    await user.click(toggle);
    expect(document.querySelector('.prisma-sidebar')).toHaveAttribute('data-mode', 'compact');
    expect(screen.getByRole('link', { name: 'Calendário' }).querySelector('svg')).toBeInTheDocument();
    expect(toggle.querySelector('svg')?.innerHTML).toBe(icon);
    await user.click(toggle);
    expect(document.querySelector('.prisma-sidebar')).toHaveAttribute('inert');
    await user.hover(screen.getByRole('button', { name: 'Revelar barra lateral' }));
    expect(document.querySelector('.prisma-sidebar')).not.toHaveAttribute('inert');
    await user.click(toggle);
    expect(document.querySelector('.prisma-sidebar')).toHaveAttribute('data-mode', 'fixed');
    expect(toggle.querySelector('svg')?.innerHTML).toBe(icon);
    await user.click(screen.getByRole('button', { name: 'Menu da conta' }));
    expect(screen.getByRole('menuitem', { name: 'Meu perfil' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'Configurações' })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('menuitem', { name: 'Sair' }));
    expect(await screen.findByRole('heading', { name: 'Boas-vindas ao Diafanís.' })).toBeInTheDocument();
  });

  it('bloqueia /equipe para ADVOGADO mas mantém acesso à Gestão Financeira na navegação', async () => {
    mockAuthApi({
      meUser: makeUser({
        nome: 'Dr. Rafael Advogado',
        role: 'ADVOGADO',
      }),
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

    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Financeiro' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Equipe' })).not.toBeInTheDocument();
  });

  it('conclui o cadastro de gestor sem indicadores de etapas', async () => {
    const fetchSpy = mockAuthApi({ meUser: null, registerSession: makeSession() });
    const user = await open('/cadastro');

    // Etapa 1: dados básicos
    expect(screen.getByRole('heading', { name: 'Crie sua conta.' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nome completo'), 'Ana Costa');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'Outra123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));
    expect(screen.getByText('As senhas precisam ser iguais.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Confirmar senha'));
    await user.type(screen.getByLabelText('Confirmar senha'), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    // Etapa 2: verificação de e-mail
    expect(
      await screen.findByRole('heading', { name: 'Verifique seu e-mail.' })
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    // Etapa 3: seleção de role centralizada
    expect(
      await screen.findByRole('heading', { name: 'Como você atua no escritório?' })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Sou gestor/i }));
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    // Etapa 4A: cadastro da organização (escritório)
    expect(
      await screen.findByRole('heading', { name: 'Cadastre seu escritório.' })
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nome do escritório'), 'Costa & Silva Advocacia');
    await user.type(screen.getByLabelText('CNPJ'), '12.345.678/0001-99');
    await user.type(screen.getByLabelText('Endereço'), 'Av. Paulista, 1000');
    await user.type(screen.getByLabelText('Cidade'), 'São Paulo');
    await user.type(screen.getByLabelText('UF'), 'SP');
    await user.click(screen.getByRole('button', { name: 'Criar escritório' }));

    // Etapa 5: página em desenvolvimento + orientação de convites únicos + saída para /dashboard
    expect(
      await screen.findByRole('heading', { name: 'Sua conta está pronta.' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Convidar equipe' })).toBeInTheDocument();

    const regCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/api/auth/register/'));
    expect(JSON.parse(String(regCall?.[1]?.body))).toMatchObject({
      nome: 'Ana Costa',
      email: 'ana@example.com',
      role: 'GESTOR',
      escritorio_nome: 'Costa & Silva Advocacia',
      cnpj: '12.345.678/0001-99',
      endereco: 'Av. Paulista, 1000',
      cidade: 'São Paulo',
      uf: 'SP',
    });

    await user.click(screen.getByRole('link', { name: 'Ir para o dashboard' }));
    expect(await screen.findByRole('heading', { name: 'Visão geral' })).toBeInTheDocument();
  });

  it('percorre o cadastro completo em 5 etapas como ADVOGADO usando código de convite', async () => {
    const fetchSpy = mockAuthApi({
      meUser: null,
      registerSession: makeSession({ role: 'ADVOGADO' }),
    });
    const user = await open('/cadastro');

    await user.type(screen.getByLabelText('Nome completo'), 'Dr. Rafael Nogueira');
    await user.type(screen.getByLabelText('E-mail'), 'rafael.novo@alfa.test');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    await screen.findByRole('heading', { name: 'Verifique seu e-mail.' });
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    await screen.findByRole('heading', { name: 'Como você atua no escritório?' });
    await user.click(screen.getByRole('radio', { name: /Sou advogado/i }));
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    // Etapa 4B: código de convite de uso único
    expect(
      await screen.findByRole('heading', { name: 'Entre na sua organização.' })
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Código de convite de uso único'), 'dfn-8k4p-2m9q');
    await user.click(screen.getByRole('button', { name: 'Entrar no escritório' }));

    expect(
      await screen.findByRole('heading', { name: 'Sua conta está pronta.' })
    ).toBeInTheDocument();

    const regCall = fetchSpy.mock.calls.find(([url]) => String(url).includes('/api/auth/register/'));
    expect(JSON.parse(String(regCall?.[1]?.body))).toMatchObject({
      nome: 'Dr. Rafael Nogueira',
      email: 'rafael.novo@alfa.test',
      role: 'ADVOGADO',
      codigo_convite: 'DFN-8K4P-2M9Q',
    });
  });

  it('permite alterar o perfil quando o convite não corresponde à seleção', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      const emailResponse = emailEndpointResponse(url, init);
      if (emailResponse) return emailResponse;
      if (url.includes('/api/auth/me/')) {
        return jsonResponse({ detail: 'Não autenticado.' }, 401);
      }
      if (url.includes('/api/auth/register/')) {
        return jsonResponse(
          {
            erro: 'Perfil incompatível com o convite.',
            detail: 'Este código de convite não está autorizado para o perfil selecionado.',
            code: 'invite_role_mismatch',
          },
          403
        );
      }
      return jsonResponse({}, 404);
    });

    const user = await open('/cadastro');
    await user.type(screen.getByLabelText('Nome completo'), 'Camila Secretária');
    await user.type(screen.getByLabelText('E-mail'), 'camila.nova@alfa.test');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'Senha123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'Senha123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    await screen.findByRole('heading', { name: 'Verifique seu e-mail.' });
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    await screen.findByRole('heading', { name: 'Como você atua no escritório?' });
    await user.click(screen.getByRole('radio', { name: /Sou advogado/i }));
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));

    await screen.findByRole('heading', { name: 'Entre na sua organização.' });
    await user.type(screen.getByLabelText('Código de convite de uso único'), 'DFN-SECR-0001');
    await user.click(screen.getByRole('button', { name: 'Entrar no escritório' }));

    expect(
      await screen.findByText(/Este código de convite não está autorizado para o perfil selecionado/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Alterar perfil' }));
    expect(
      await screen.findByRole('heading', { name: 'Como você atua no escritório?' })
    ).toBeInTheDocument();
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
    expect(await screen.findByText('Código inválido. Confira os 6 dígitos.')).toBeInTheDocument();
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

  it('mantém cadastro na conta quando o provedor não consegue enviar o código', async () => {
    const spy = mockAuthApi();
    const fallback = spy.getMockImplementation()!;
    spy.mockImplementation((input, init) => String(input).includes('/email/start/')
      ? Promise.resolve(jsonResponse({ detail: 'Envio indisponível. Tente novamente.' }, 503))
      : fallback(input, init));
    const user = await open('/cadastro');
    await user.type(screen.getByLabelText('Nome completo'), 'Ana Silva');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'StrongPass123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Envio indisponível');
    expect(screen.queryByRole('heading', { name: 'Verifique seu e-mail.' })).not.toBeInTheDocument();
  });

  it('confirma no backend um código diferente do antigo PIN de demonstração', async () => {
    const spy = mockAuthApi();
    const fallback = spy.getMockImplementation()!;
    spy.mockImplementation((input, init) => String(input).includes('/email/confirm/')
      ? Promise.resolve(jsonResponse({ verification_token: 'server-email-proof', expires_in: 600 }))
      : fallback(input, init));
    const user = await open('/cadastro');
    await user.type(screen.getByLabelText('Nome completo'), 'Ana Silva');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'StrongPass123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));
    await screen.findByRole('heading', { name: 'Verifique seu e-mail.' });
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '936271');
    await user.click(screen.getByRole('button', { name: 'Prosseguir' }));
    await screen.findByRole('heading', { name: 'Como você atua no escritório?' });
    const confirm = spy.mock.calls.find(([url]) => String(url).includes('/email/confirm/'));
    expect(JSON.parse(String(confirm?.[1]?.body))).toMatchObject({ code: '936271' });
    expect(screen.queryByText(/Ambiente de demonstração/)).not.toBeInTheDocument();
  });

  it('só apresenta sucesso na recuperação depois da API salvar a nova senha', async () => {
    const spy = mockAuthApi();
    const fallback = spy.getMockImplementation()!;
    spy.mockImplementation((input, init) => String(input).includes('/password-reset/complete/')
      ? Promise.resolve(jsonResponse({ detail: 'A autorização expirou. Solicite outro código.' }, 400))
      : fallback(input, init));
    const user = await open('/esqueci-senha');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'Recuperar acesso' }));
    await screen.findByRole('heading', { name: 'Confira seu e-mail.' });
    await user.click(screen.getByRole('button', { name: 'Inserir código' }));
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    await screen.findByRole('heading', { name: 'Redefinir senha.' });
    await user.type(screen.getByLabelText('Nova senha'), 'NewStrongPass123');
    await user.type(screen.getByLabelText('Confirmar senha'), 'NewStrongPass123');
    await user.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('A autorização expirou');
    expect(screen.queryByRole('heading', { name: 'Tudo pronto.' })).not.toBeInTheDocument();
    const reset = spy.mock.calls.find(([url]) => String(url).includes('/password-reset/complete/'));
    expect(JSON.parse(String(reset?.[1]?.body))).toMatchObject({
      email: 'ana@example.com', verification_token: 'email-proof', password: 'NewStrongPass123',
    });
  });

  it('conta antiga confirma e-mail antes de concluir o login', async () => {
    const spy = mockAuthApi();
    const fallback = spy.getMockImplementation()!;
    let verified = false;
    spy.mockImplementation((input, init) => {
      const url = String(input);
      if (url.includes('/email/confirm/')) verified = true;
      if (url.includes('/auth/login/') && !verified) {
        return Promise.resolve(jsonResponse({ code: 'email_not_verified', detail: 'Confirme seu e-mail.' }, 403));
      }
      return fallback(input, init);
    });
    const user = await open('/login');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Senha', { exact: true }), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('heading', { name: 'Confirme seu e-mail.' });
    expect(screen.queryByRole('heading', { name: 'Visão geral' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Dígito 1 de 6'), '123456');
    await user.click(screen.getByRole('button', { name: 'Confirmar e entrar' }));
    await screen.findByRole('heading', { name: 'Visão geral' });
    expect(spy.mock.calls.filter(([url]) => String(url).includes('/auth/login/'))).toHaveLength(2);
  });

});

# Arquitetura Frontend — Diafanís

## Contexto e direção

O Diafanís é uma PoC de gestão para escritórios de advocacia, com foco regional em Petrolina/PE e Juazeiro/BA. O workspace reúne dois repositórios independentes: `diafanis-UI` (frontend) e `diafanis-api` (Django REST Framework).

**A landing page e a página Sobre nós definem a nova identidade visual do produto.** As features internas ainda carregam o visual anterior e precisam ser migradas. A separação entre páginas públicas e aplicação operacional é estrutural; a diferença de identidade atual é transitória.

Consulte o [design system](design_system.md) antes de criar ou alterar interfaces. Os antigos prompts baseados em azul, Inter/Plus Jakarta Sans e `GlassPanel` não são mais a especificação visual vigente.

## Stack e organização

- React 18, TypeScript estrito e Vite; gerenciamento de pacotes com Yarn.
- TanStack Router com árvore de rotas montada manualmente em `src/app/App.tsx`.
- Tailwind CSS, CSS por feature, Radix/shadcn e componentes próprios.
- Zod para validações; Vitest, Testing Library e jsdom para testes.
- Framer Motion e GSAP para animações, além de efeitos WebGL específicos.
- `next-themes` como provedor global de tema. As páginas institucionais usam base escura própria.

```text
src/
  app/                 Entrada, providers e montagem do router
  routes/              Rotas públicas e operacionais
  layout/              Sidebar, header e navegação mobile internos
  features/
    landing/           Landing e demonstrações da nova identidade
    about/             Sobre nós e componentes visuais associados
    auth/              Login, cadastro e recuperação de senha
    calendar/          Calendário e eventos locais
    deadlines/         Simulador de prazos
    triage/            Central de documentos com dados simulados
    messages/          Mensagens, modelos e notificações simuladas
    financial/         Integração de clientes e faturas com a API
    events/            Diálogo compartilhado de evento
    ui/                Componentes reutilizáveis e elementos da marca
  shared/              Utilitários compartilhados
  styles/              CSS e tokens globais da interface anterior
```

`docs/` registra requisitos e diretrizes. `references/` contém imagens e protótipos históricos. `public/media/` contém mídia institucional e seu arquivo de fontes.

## Organização de Sobre nós

`features/about/AboutPage.tsx` compõe a página e gerencia seu título. As seções estão em `AboutHero`, `AboutPillars`, `AboutValues`, `AboutTeam` e `AboutContact`. Estados de interação ficam nas seções que os utilizam; o hero também encapsula seu ciclo de animação GSAP.

`Reveal` e `TeamCard` são componentes locais. `content.ts` contém pilares e valores; `team.ts` contém os integrantes. O hook local `hooks/useReducedMotionPreference.ts` acompanha a preferência de movimento reduzido.

`about.css` é o ponto de entrada dos estilos: importa os arquivos de `styles/` na ordem da cascata original, separando base, hero, seções, pilares, valores, equipe, contato e regras responsivas. Header, footer e estilos institucionais compartilhados continuam sendo reutilizados da landing.

## Rotas e layouts

As rotas `/`, `/sobre-nos`, `/login`, `/cadastro`, `/esqueci-senha` e `/redefinir-senha` são renderizadas sem o shell operacional. A decisão está em `src/routes/__root.tsx`.

As rotas `/dashboard`, `/calendar`, `/deadlines`, `/triage`, `/messages` e `/financial` usam sidebar, header e menu mobile. Esse shell ainda pertence ao visual anterior e faz parte da migração.

Não há proteção de acesso nas rotas atuais. Login e cadastro validam campos localmente; não estabelecem sessão autenticada. A rota de redefinição redireciona para recuperação de senha.

## Dados e integrações atuais

| Módulo | Fonte de dados e comportamento |
| --- | --- |
| Dashboard | Atalhos; indicadores gerenciais previstos ainda pendentes |
| Calendário | Dados de exemplo e `localStorage`; estrutura mensal fixada em setembro de 2026 |
| Prazos | Cálculo local simplificado de dias úteis ou corridos; agendamento via `localStorage` |
| Triagem | Dados simulados e estado local |
| Mensagens | Dados simulados e estado local; sem disparo real pela UI |
| Financeiro | CRUD HTTP de faturas e consulta de clientes em `features/financial/api.ts` |

O simulador exclui apenas sábados e domingos na contagem útil. Feriados e suspensões não são calculados. Demonstrações institucionais não devem ser interpretadas como evidência de capacidades implementadas nos módulos.

O cliente financeiro usa `VITE_API_URL` com fallback para a URL remota definida no código. Em localhost e domínios `vercel.app`, prioriza `/api` relativo. O proxy de desenvolvimento em `vite.config.ts` e os rewrites em `vercel.json` apontam para Cloud Run. Há compatibilidade com caminhos legados em caso de 404. Ao trocar o backend, revisar cliente, proxy e rewrites em conjunto.

## Diretrizes de evolução

- Adotar a linguagem da landing e de Sobre nós em novas telas e nas migrações, adaptando sua densidade ao uso operacional.
- Preservar comportamento e integração durante alterações visuais; registrar separadamente funcionalidades ainda simuladas.
- Manter componentes específicos em sua feature e extrair para `features/ui` apenas elementos realmente compartilhados.
- Separar componentes extensos, lógica de domínio e acesso a dados conforme a feature evoluir.
- Consolidar tokens da nova identidade sem alterar globalmente as telas antigas de forma não revisada.
- Manter responsividade, foco, teclado, contraste e movimento reduzido como critérios de aceitação.
- Consultar o documento de requisitos para o escopo funcional e este documento para a arquitetura implementada.

## Execução e validação

```bash
yarn install
yarn dev
yarn build
yarn test
```

`yarn build` executa TypeScript e a build do Vite. `yarn test` executa os testes automatizados. Ainda não há script ou configuração de ESLint/Prettier no repositório; não assumir que essas verificações estão disponíveis.

Para mudanças de UI, complementar os testes aplicáveis com inspeção visual de desktop e mobile. O sucesso dos testes não comprova a migração visual ou a integração dos fluxos simulados.

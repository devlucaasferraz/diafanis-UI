# Arquitetura Frontend — Diafanís

Referência: 30/11/2026. Este documento descreve o estado observado no código.
O [system design](system_design.md) define o alvo e o [plano de implementação](implementation_plan.md) organiza a evolução; propostas nesses documentos ainda não são recursos disponíveis.

## Contexto e direção

O Diafanís é uma PoC de gestão para escritórios de advocacia, com foco regional em Petrolina/PE e Juazeiro/BA. O workspace reúne dois repositórios independentes: `diafanis-UI` (frontend) e `diafanis-api` (Django REST Framework).

**A landing page e a página Sobre nós definem a nova identidade visual do produto.** O shell e o calendário iniciam a migração Prisma; os demais módulos ainda carregam composições anteriores. A separação entre páginas públicas e aplicação operacional é estrutural; a diferença de identidade atual é transitória.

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
    calendar/          Agenda semanal/mensal e CRUD integrados à API
    deadlines/         Calculadora Prisma com simulação e persistência pela API
    triage/            Esteira de documentos: coletas abertas, revisão e atendimento humano pela API
    clients/           Cadastro, consulta e edição de clientes pela API
    messages/          Relacionamento, composição de texto e acesso ao WhatsApp
    financial/         Integração de clientes e faturas com a API
    team/              Equipe e convites integrados à API
    plans/             Placeholder de planos; sem cobrança integrada
    events/            Diálogo compartilhado de evento
    ui/                Componentes reutilizáveis e elementos da marca
  shared/              Utilitários compartilhados
  styles/              CSS global e tokens isolados do shell Prisma
```

`docs/` registra requisitos e diretrizes. `references/` contém imagens e protótipos históricos. `public/media/` contém mídia institucional e seu arquivo de fontes.

## Organização de Sobre nós

`features/about/AboutPage.tsx` compõe a página e gerencia seu título. As seções estão em `AboutHero`, `AboutPillars`, `AboutValues`, `AboutTeam` e `AboutContact`. Estados de interação ficam nas seções que os utilizam; o hero também encapsula seu ciclo de animação GSAP.

`Reveal` e `TeamCard` são componentes locais. `content.ts` contém pilares e valores; `team.ts` contém os integrantes. O hook local `hooks/useReducedMotionPreference.ts` acompanha a preferência de movimento reduzido.

`about.css` é o ponto de entrada dos estilos: importa os arquivos de `styles/` na ordem da cascata original, separando base, hero, seções, pilares, valores, equipe, contato e regras responsivas. Header, footer e estilos institucionais compartilhados continuam sendo reutilizados da landing.

## Rotas e layouts

As rotas `/`, `/sobre-nos`, `/login`, `/cadastro`, `/esqueci-senha` e `/redefinir-senha` são renderizadas sem o shell operacional. A decisão está em `src/routes/__root.tsx`.

As rotas `/dashboard`, `/calendar`, `/deadlines`, `/triage`, `/clients`, `/messages`, `/financial` e `/equipe` usam o shell Prisma, com sidebar, header e menu mobile. `/planos` é renderizada fora desse shell. Calendário, Prazos, Atendimento, Financeiro, Clientes e Relacionamento já têm composições próprias na identidade Prisma; os demais módulos seguem a migração por feature.

O `AuthProvider` consulta `/api/auth/me/` para hidratar a sessão por cookie HttpOnly.
As rotas operacionais exigem autenticação e trial ativo; financeiro e equipe também
verificam as permissões do perfil. `/planos` continua acessível a contas com trial
expirado. A autorização efetiva permanece no backend.

O cadastro verifica o e-mail antes de escolher perfil e organização. A interface
solicita um código real, confirma no backend e envia a comprovação opaca como
`email_verification_token` ao concluir o cadastro. Contas antigas não verificadas
também podem confirmar o e-mail no login. Não existe PIN de demonstração na aplicação.

A recuperação solicita um código em `/api/auth/password-reset/start/`, confirma em
`/confirm/` e envia a nova senha e a comprovação para `/complete/`. Sucesso só é
mostrado após a API confirmar a alteração; as sessões anteriores são revogadas.
Reenvio e falhas de envio/validação têm feedback da API. Códigos e comprovações
ficam apenas no estado em memória da interface. A rota `/redefinir-senha` direciona
para esse fluxo de recuperação.

## Base de produção

O frontend usa Cloudflare Workers Static Assets. O fluxo inicial foi deploy direto;
os logs de 29/11/2026 também mostram builds conectadas ao Git pelo Workers Builds.
A configuração esperada é `main` com `wrangler deploy` e demais branches com
`wrangler preview`; o bloco `previews` no Wrangler permite essas prévias. Conferir
as configurações efetivas do painel conforme o [README](../README.md#publicação-na-cloudflare).
Preview do frontend não fornece uma API de homologação automaticamente.
A API usa Nginx, Gunicorn e PostgreSQL
na EC2 via Docker Compose. O runtime usa a role `diafanis_app`, sem superusuário ou
bypass de RLS. SQLite foi removido.

A permissão compartilhada da API exige `read` para GET/HEAD/OPTIONS e `write` para
POST/PUT/PATCH/DELETE, tanto com Bearer quanto com cookie, inclusive para ADMIN.
Escopos insuficientes retornam 403 `insufficient_scope`. RBAC, trial e RLS continuam
sendo verificações adicionais. Os endpoints públicos de autenticação têm seu
contrato próprio.

E-mails de autenticação são reais, enviados via Resend SMTP; templates HTML/TXT
ficam em `accounts/templates/accounts/emails/` no backend. O fluxo de cadastro
aprovado não mostra etapas numeradas, mantém os campos no formato existente e usa
títulos/textos à esquerda e a frase lateral fixa “Clareza em cada detalhe.”.

## Dados e integrações atuais

| Módulo | Interface atual | API atual / lacuna |
| --- | --- | --- |
| Dashboard | Atalhos | Sem agregado gerencial integrado |
| Calendário | Prisma: semana/mês, detalhes estruturados, enum e CRUD HTTP | Usa `/api/eventos/` com permissões, filtros e paginação; lembretes ainda pendentes |
| Prazos | Prisma: Petrolina/TJPE e Juazeiro/TJBA, cálculo HTTP, memória e salvamento com evento vinculado | Usa feriados cadastrados; faltam fonte/cobertura versionada, idempotência e homologação do motor |
| Atendimento | Esteira Prisma de atendimentos abertos, revisão e pedidos de ajuda | `/api/triagens/`, histórico, revisão e arquivos privados; sem criação ativa de triagem pelo advogado |
| Acervo do cliente | Dentro de Clientes: arquivos históricos, consulta/download e anexo manual | `/api/documentos/?cliente=…`, sem filtro por coleta ativa ou aprovação |
| Clientes | PF/PJ, busca por nome/CNPJ, filtros por tipo/cidade/UF e overview lateral | GET/POST/PATCH em `/api/clientes/`; endereço em model próprio, contrato aninhado |
| Relacionamento | Aniversários do dia, modelos de texto e composição por cliente | Consulta o catálogo de clientes e abre WhatsApp com texto preparado, sem confirmar envio |
| Financeiro | Prisma: recebimentos/despesas, período mensal, abas de visão geral/recebimentos/despesas, gráfico Recharts alimentado por faturas, clientes PF/PJ, status visuais, PDF anual/por intervalo e painel lateral por HTTP | Forma de pagamento, clientes PJ e relatório integrados à API; histórico financeiro completo ainda não implementado |
| Equipe e convites | Integração real | Perfis, convites de uso único e gestão do escritório |
| Planos | Placeholder após trial | Sem assinatura, checkout ou cobrança automática |
| WhatsApp/bot | Apenas demonstração | Não existe integração, worker nem pipeline de webhook nestes repositórios; confirmado pelo produto |

A calculadora operacional de prazos usa `/api/comarcas/`,
`/api/prazos/simular/` e `/api/prazos/`; não calcula vencimento localmente nem grava
agenda em localStorage. O backend considera os feriados/suspensões cadastrados;
isso não fornece calendários automaticamente atualizados ou regras homologadas.
As fontes e os limites da base manual estão documentados no repositório. A apresentação diária reconstrói
a regra atual a partir da memória resumida, sem escolher uma nova data final.
A entrega para a apresentação usa a base anual de 2026 mantida manualmente no
backend e permite salvar o prazo com evento vinculado. Não há selo ou bloqueio de
homologação na UI por decisão do produto. Atualização automática e os controles
completos de cobertura/homologação continuam pendentes. Processo e escolha de outro responsável ainda não estão nesta UI.
As divergências conhecidas na suíte de prazos precisam ser reavaliadas antes da
homologação. Fontes e evolução proposta: [calendários judiciais](judicial_calendar_sync.md).
Demonstrações institucionais não devem ser interpretadas como evidência de capacidades implementadas nos módulos.

Há confirmação fictícia também no backend: `mensagens/views.py::enviar` marca
`enviado` sem disparo; `triagem/services.py` preenche mensagens/histórico e
`enviado_whatsapp` a partir de flags. A UI de triagem desabilita os disparos
automáticos; a fase de canal real deve corrigir esses contratos e preservar o legado como sem evidência de entrega, sem apagá-lo.

O cliente compartilhado usa `VITE_API_URL` com fallback para `https://api.diafanis.app.br`.
Em localhost e domínios `vercel.app`, prioriza `/api` relativo. O proxy de desenvolvimento
e os rewrites da Vercel também apontam para esse domínio. As requisições incluem
cookies e o cabeçalho `X-Requested-With`. Há compatibilidade com caminhos legados
de clientes/faturas em caso de 404. Ao trocar o backend, revisar cliente, proxy e
rewrites em conjunto.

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

## Primeira fatia Prisma: shell e agenda

O shell em `layout/` usa navegação compartilhada entre desktop/mobile e preserva
as permissões da sessão. `SidebarContext` guarda somente a preferência visual
(fixa, trilho de ícones ou autohide); o botão mantém o mesmo Ionicon nos três modos.
A área autohide pode ser revelada por mouse, foco ou clique e fechada por Escape.
Conta e notificações usam menus shadcn/Radix; perfil e configurações estão
indisponíveis. Logout continua usando a sessão real. A consulta de notificações
fica em `features/notifications`, filtra o receptor atual e trata erros reais.
Pedidos de ajuda da triagem aparecem no sino global, com acesso ao cliente em
Atendimento. A esteira mantém o estado “Solicitou ajuda” na lista, sem banner
de notificação duplicado.

`CalendarContainer` compõe toolbar, semana, mês, detalhes e formulário. HTTP e
validação de contratos ficam em `calendar/api.ts` e `calendar-api.types.ts`;
`useCalendarEvents` gerencia cancelamento, recarga e estados. Cálculos puros de
datas e colisões ficam em `calendar-dates.ts` e `calendar-layout.ts`. O CSS da
agenda fica na própria feature. Não há leitura de agenda do localStorage nem
fallback para os exemplos antigos. Componentes antigos de calendário continuam
apenas como legado e fixtures de testes; a rota usa o novo container.

A grade inclui sete dias, eventos de dia inteiro e segmentação por dia de eventos
longos. Altura/posição usam minutos exatos; eventos menores que 20 minutos têm
alvo visual mínimo, com faixa de duração proporcional e detalhes completos ao
abrir. Colisões consideram também esse alvo mínimo. Datas seguem o fuso do
navegador e são transmitidas em ISO/UTC; a configuração de fuso por escritório
continua pendente. O formulário permite início/término em dias diferentes.

A API expõe cliente, processo e responsável quando associados ao evento. Local
continua fora do contrato. O detalhe flutuante mostra o ícone ao lado do título e campos
estruturados para prazos. Eventos comuns oferecem edição e exclusão com confirmação;
erros da API preservam o formulário e os dados na grade. As capacidades retornadas
pela API e o perfil limitam as ações. Prazos vinculados são gerenciados no módulo
Prazos, cuja UI ainda precisa de integração; lembretes continuam pendentes.

`CalendarActionsContext` liga cards às mutações de `useCalendarEvents` sem acoplar
as grades ao HTTP. `AgendaEventForm` atende criação e edição; `DeleteEventDialog`
exige confirmação e aguarda persistência. As mutações só alteram a grade após
sucesso e invalidam os outros intervalos em cache.

O enum `EventType` e seus rótulos são gerados a partir de `core.enums.TipoEvento`
da API. `EventTypePicker` usa RadioItem shadcn/Radix; `EventTypeIcon` reutiliza o mapa
de ícones no seletor e nos detalhes flutuantes. Os blocos das grades semanal e
mensal preservam a composição anterior, sem ícones ou dados adicionais.
Fontes, categorias e limites estão em [Tipos de evento](calendar_event_types.md).


## Atualização e desempenho da agenda

A grade não depende da conclusão do fetch para ser desenhada; loading fica no
indicador da toolbar. `useCalendarEvents` usa `CalendarRangeCache` exclusivamente
em memória por montagem/conta/escritório/perfil, com TTL de 30 segundos e até oito
intervalos recentes. Um mês já carregado pode atender semanas contidas nele.
As respostas de intervalos anteriores são canceladas e não substituem os dados
visíveis. Após confirmação de criação pela API, o evento retornado é aplicado ao
intervalo atual e os demais caches são invalidados. Se o intervalo ainda estiver
carregando ou tiver erro, uma leitura completa é necessária. Retry ignora o cache.
Não há sincronização em tempo real ou polling: alterações feitas por outra sessão
podem usar dados de cache com até 30 segundos ao consultar um período. Permanecer
no mesmo período não dispara busca automática após esse tempo.

Formatadores Intl são reutilizados; eventos são indexados por dia em memória e
os layouts semanais são calculados uma vez por conjunto de dados. A visão de dia
todo fica em uma faixa horizontal separada acima dos horários; não participa
do cálculo de colisões dos compromissos temporizados.
Diagnóstico e limites: [Desempenho do calendário](calendar_performance.md).


## Clientes e Relacionamento — entrega de 01/12/2026

`/clients` usa `ClientsPage` e `ClientTable`, seguindo a tabela/drawer Prisma da
branch `feature/financeiro-minimalista`: nome com ícone PF/PJ, CPF/CNPJ, telefone e
cidade/UF. Nascimento não aparece na listagem. Busca por nome/CNPJ,
filtros por tipo/cidade/UF reunidos em popover junto à busca e paginação de 10 registros operam sobre o catálogo real,
carregando todas as páginas da API. Nome e linha abrem o overview em `ClientDrawer`;
o menu oferece consulta, edição e Preparar mensagem. Telefone tem link de contato.

O mesmo drawer alterna entre overview e `ClientForm`. PF usa CPF e nascimento
opcional em Dados complementares; PJ usa razão social/CNPJ sem enviar CPF ou
nascimento. O endereço é objeto aninhado (`endereco`) persistido em model
`Endereco`, com CEP, logradouro, número, complemento, bairro, cidade e estado.
O overview mostra documento, contato, endereço e datas de cadastro/atualização.
Não há exclusão de clientes nesta entrega.

A API correspondente está na branch `feature/cadastro-clientes`, baseada no contrato PF/PJ de `feature/formas-pagamento`.
A migration `clientes.0007_endereco` cria a relação opcional um-para-um e RLS
nativo derivado do escritório do cliente, preservando dados existentes.
Cliente/endereço são salvos em transação; PATCH omitido preserva endereço e
`endereco: null` o remove. O escritório é definido pela sessão/API.
A UI verifica metadados de suporte antes de enviar PJ ou endereço a uma API
antiga que poderia ignorar esses campos; confirmação exige retorno compatível.
Essa migration precisa ser publicada antes do frontend correspondente. Nenhum
deploy foi feito nesta implementação.

`/messages` usa `RelationshipPage`: sugestões de aniversário, modelos locais de
texto (Aniversário, Audiência e Data especial), composição e acesso ao WhatsApp.
Não há cadastro ou edição de clientes dentro dessa tela. Preparar mensagem na
lista ou no detalhe de Clientes navega para `/messages?clientId=…`, com o mesmo
cliente selecionado. Um identificador inexistente é tratado explicitamente.
As duas telas usam `features/clients/api.ts`, incluindo todas as páginas do
catálogo, validação do contrato e tratamento de erro recuperável.

A lista de relacionamento prioriza aniversários conforme a data civil de Recife,
sem duplicar clientes nem exibir seções de sugestões vazias. Os modelos são
textos editáveis; rascunhos por cliente ficam somente em memória enquanto a tela
estiver montada. Não há sugestões fictícias de audiência ou reunião. No desktop,
lista e editor ficam lado a lado; no celular, selecionar cliente alterna para o
editor, com retorno à busca preservando o rascunho.

Abrir no WhatsApp usa `wa.me` com número brasileiro válido com DDD e texto
codificado; o usuário conclui o envio na conversa. Copiar trata falhas da área de
transferência. O bot tem ações visuais desabilitadas para a mensagem individual e para Enviar
sugestões do dia, junto à lista de sugestões quando houver aniversários. Não há
previsão de disponibilidade. Nenhuma mensagem é marcada como enviada, agendada
ou persistida por essa UI. O endpoint legado `enviar` não é chamado. O CRUD legado
de mensagens/modelos permanece fora dessa rota; notificações internas continuam
no menu do shell.

Navegação, dashboard e cabeçalhos usam `IoPeopleOutline` em Clientes,
`IoChatbubblesOutline` em Relacionamento e `IoIdCardOutline` em Equipe. A demonstração
da landing também se chama Relacionamento. `tests/visual/clients.html` permite
revisão das duas telas e da navegação com dados fictícios de teste; não integra o
build de produção.

### Atendimento e acervo de documentos do cliente

As responsabilidades são separadas:

- `/triage` mostra apenas atendimentos não arquivados e não concluídos, com os
  documentos vinculados às coletas abertas. Prioriza Solicitaram ajuda e mantém
  resumo, revisão, histórico, vinculação de processo e Assumir atendimento.
  Não lista todo o cadastro de clientes nem arquivos de coletas anteriores.
- Clientes (`/clients`) tem acervo próprio em `ClientDocumentsArchive`, aberto
  pelo botão Documentos do overview ou pelo menu da tabela. Consulta
  `/api/documentos/?cliente=…`, com conferência adicional do identificador do
  cliente na UI. Arquivos de atendimentos encerrados e anexos sem triagem
  permanecem acessíveis, independentemente de seu status de revisão. Registros
  aguardando envio, sem arquivo, não ocupam o acervo.

O acervo oferece busca, prévia autenticada, download e anexo manual arrastável.
Não consulta nem cria sessões de triagem. A esteira também permite anexo manual
como apoio ao atendimento, vinculado à coleta selecionada. Ambos enviam status
PENDENTE: anexar não equivale a aprovar. Não há aprovação/reprovação, estado do bot
ou Assumir atendimento dentro do acervo.

Notificações de ajuda continuam apontando para `/triage?caseId=…`, com seleção do
cliente e da coleta. Assumir atendimento registra a intervenção manual pela API,
mostra a transição para o WhatsApp e prepara a saudação com os dados da sessão.
A ação Retomar bot permanece desabilitada, pois não existe integração real. A UI
não afirma que está integrada ao bot nem confirma entrega de mensagens.
O transporte HTTP de documentos e os componentes de prévia/dropzone são
reutilizados, sem compartilhar a lógica de ciclo de vida da triagem.

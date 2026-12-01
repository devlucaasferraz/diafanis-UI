# Design System — Diafanís

## Referência visual vigente

Desde a atualização de 26/11/2026, a **landing page (`/`) e a página Sobre nós (`/sobre-nos`) são a referência da nova UI do Diafanís**. Sua identidade deve orientar a evolução do produto, incluindo as features internas.

O visual azul com Inter/Plus Jakarta Sans e painéis `GlassPanel` das telas internas pertence à interface anterior. A coexistência desses estilos é um estado de transição; não representa dois sistemas visuais definitivos.

## Linguagem visual

- Base preta e superfícies em cinza escuro, com texto branco suave e hierarquia em tons neutros.
- Tipografia Manrope, títulos de peso contido, espaçamento entre letras mais fechado e composição editorial com respiro.
- Seções amplas, alinhamentos claros e divisores discretos; evitar excesso de cards, badges, sombras e contornos.
- Prisma, luz e transparência como elementos de marca, com uso pontual de WebGL, fotografia e vídeo nas páginas institucionais.
- Ações claras, ícones discretos e cor reservada a significado, foco e destaques específicos.
- Texto direto, centrado em clareza, precisão, critério e escuta.

Nas features operacionais, adaptar essa linguagem à leitura de tabelas, formulários e calendários. Títulos de hero, vídeos e animações de apresentação não precisam ser reproduzidos nas telas de trabalho.

## Fontes de implementação

| Referência | Arquivo |
| --- | --- |
| Base da landing, tipografia e composição | [`landing.css`](../src/features/landing/landing.css) |
| Sobre nós, pilares, valores e equipe | [`about.css`](../src/features/about/about.css) |
| Demonstrações das features na nova identidade | [`solutions.css`](../src/features/landing/solutions.css) e [`SolutionScene.tsx`](../src/features/landing/SolutionScene.tsx) |
| Botões da marca | [`brand-button.tsx`](../src/features/ui/brand-button.tsx) e [`brand-button.css`](../src/features/ui/brand-button.css) |
| Símbolo da marca | [`brand-mark.tsx`](../src/features/ui/brand-mark.tsx) |
| Cabeçalho e rodapé institucionais | [`LandingHeader.tsx`](../src/features/landing/LandingHeader.tsx) e [`LandingFooter.tsx`](../src/features/landing/LandingFooter.tsx) |

As demonstrações da landing ajudam a orientar a adaptação visual, mas não comprovam integração ou funcionamento das features correspondentes.

## Cores e tokens existentes

Os valores abaixo descrevem o código atual, sem criar uma nova camada global de tokens:

| Contexto | Tokens e valores |
| --- | --- |
| Landing | `--lp-black: #000`, `--lp-white: #f4f4f1`, `--lp-muted: #a0a4ab`, `--lp-line: #ffffff26` |
| Sobre nós | `--about-bg: #000`, `--about-ink: #f4f4f1`, `--about-muted: #a6aeb9`, `--about-subtle: #7f8998`, `--about-accent: #bfd8ef` |
| Demonstrações | `--demo-surface: #131313`, `--demo-line: #ffffff12`, `--demo-muted: #959595`, `--demo-text: #e4e4e4`, `--demo-green: #a9d4bd` |

Esses tokens ainda são locais. A futura migração deve consolidar os valores compartilhados em tokens semânticos, preservando as diferenças justificadas de contexto. Não tratar os tokens azuis de `globals.css` como especificação da nova identidade.

Estados de erro, atenção, audiência e sucesso continuam precisando de distinção semântica, contraste e rótulos. A paleta neutra não deve eliminar informação operacional nem depender exclusivamente de cor.

## Tipografia e componentes

A fonte da nova identidade é **Manrope**, carregada em `landing.css` nos pesos 400, 500, 600 e 700. A landing usa corpo de 16px, títulos fluidos com `clamp()` e peso predominantemente 400. As features anteriores ainda usam Inter e Plus Jakarta Sans por meio da configuração global; sua substituição está pendente.

`BrandButton` é a referência compartilhada para ações da marca: formato `pill` ou `rectangular`, superfície `solid`, `glass` ou `transparent`, suporte a `asChild` e largura total. A aparência padrão usa fundo preto, texto claro, contorno discreto e inversão no hover. Usar as variantes conforme a densidade e a função da tela, sem transformar todo controle em CTA institucional.

Radix/shadcn continua sendo uma base técnica de composição e acessibilidade. Sua presença não exige manter a aparência anterior. `GlassPanel`, `Button` e `BrandLogo` existentes devem ser avaliados durante a migração; a adoção do símbolo novo, isoladamente, não significa que o componente inteiro já segue a nova identidade.

## Cabeçalhos das funcionalidades

As telas operacionais usam `features/ui/page-header.tsx` e a classe
`feature-page`. O título ocupa a área do shell diretamente, sem moldura, fundo
próprio ou barra de janela interna. Páginas públicas e autenticação mantêm sua
composição própria.

- Recuo único: 28px no desktop e 20px vertical/16px horizontal até 760px.
- Título Manrope, peso 400, 30px no desktop e 25px no celular; linha 1.2.
- Ionicon de 24px à esquerda, em cinza neutro, alinhado ao título; intervalo 12px
  no desktop e 10px no celular. Reutilizar o símbolo da navegação da funcionalidade.
- Ações à direita, com quebra de linha no celular; contexto opcional abaixo do
  título. Não inserir etiquetas ou subtítulos acima que desloquem seu alinhamento.
- Espaço de 28px entre cabeçalho e conteúdo. Evitar regras locais que redefinam a
  tipografia/recuo do cabeçalho em cada feature.
- Abas e filtros ficam depois do cabeçalho. Clientes e Relacionamento têm
  cabeçalhos e rotas próprios, sem alternância de responsabilidades por abas.

## Movimento, responsividade e acessibilidade

- Reservar efeitos de luz, prisma e cenas animadas para contextos em que contribuam para a comunicação.
- Nas features, priorizar feedback curto e previsível, sem atrasar ações ou prejudicar leitura e foco.
- Respeitar `prefers-reduced-motion`, oferecer conteúdo legível sem animação e liberar recursos de efeitos ao desmontar componentes.
- Preservar foco visível, navegação por teclado, rótulos de formulário e contraste legível.
- Adaptar grids, navegação e espaçamentos ao conteúdo e à largura disponível. Os breakpoints institucionais não constituem uma especificação automática para tabelas e calendários.
- Manter controles de toque confortáveis e evitar rolagem horizontal da página; tabelas podem ter sua própria área de rolagem quando necessário.

A identidade institucional atual é escura independentemente do tema global. O suporte claro/escuro das features anteriores existe, mas ainda não há uma especificação consolidada da nova identidade em tema claro.

## Especificação operacional alvo (29/11/2026)

Esta seção orienta a migração; ainda não representa CSS/componentes instalados.
O cadastro aprovado é a referência de minimalismo: textos e títulos à esquerda,
campos com disposição funcional, frase lateral fixa e nenhuma etapa decorativa.
A landing define a identidade; as cenas de Soluções definem a composição de cada tarefa.

| Elemento | Direção operacional |
| --- | --- |
| Canvas/superfície | Base `#000`, superfície `#131313`, texto `#f4f4f1`; bordas neutras discretas, sem azul como cor estrutural |
| Tipografia | Manrope compartilhada; corpo 14–16px, metadados 12–13px, títulos 28–36px/400–500; números monetários alinhados e legíveis |
| Espaçamento | Escala proposta 4/8/12/16/24/32/48px; respiro entre seções sem criar hero dentro de toda tela |
| Cabeçalho de tela | Título e contexto curto à esquerda; ação principal clara; filtros junto ao conteúdo, sem parágrafos instrutivos redundantes |
| Listas e tabelas | Cabeçalho estável, seleção/filtros/paginação, detalhes sob demanda; indicadores apenas quando ajudam uma decisão |
| Estados | Carregando, vazio, sem resultado, erro recuperável, sem permissão e sucesso real; nunca popular vazio com mock |
| Cor | Reservada a status, prioridade, foco e ação destrutiva; rótulo/ícone acompanha a cor; validar contraste, não copiar tons translúcidos da animação cegamente |
| Movimento | Feedback curto; sem cursor roteirizado, autoplay, transições por etapa ou WebGL no caminho operacional |

### Componentes a consolidar

- `AppShell`: navegação desktop/mobile e contexto do escritório. Rótulos curtos: Visão geral, Calendário, Prazos, Financeiro, Documentos, Clientes e Equipe. Nomes de rotas existentes podem ser preservados durante a migração; mensagens ficam ligadas ao relacionamento do cliente, sem sumir com notificações internas.
- `PageHeader`, `Toolbar`, `DataTable`, `EntityList` e `DetailPane`: base comum para listas/detalhes. Sem cards adicionais para envolver cada bloco de informação.
- `FormField`, `Dialog/Drawer`, `DateTimeField`, `EmptyState`, `InlineAlert` e `StatusLabel`: acessibilidade e estados consistentes. Avaliar os componentes existentes antes de criar duplicatas.
- `EventDialog` existente: reaproveitar sua interação/estética, substituindo o salvamento local por contrato de domínio na tela operacional. A demo continua isolada da API de produção.
- Tokens semânticos propostos: `--app-bg`, `--app-surface`, `--app-text`, `--app-muted`, `--app-border`, `--app-focus` e estados semânticos. Consolidar valores compartilhados sem importar a folha inteira da landing nas features.

### Aplicação às cinco cenas

| Tela | Composição de referência | Adaptação necessária |
| --- | --- | --- |
| Calendário | Semana, eventos discretos e detalhe de audiência | Semana/mês/lista reais, filtros e criação acessível |
| Prazos | Formulário lateral, memória e resultado com adicionar evento | Dados/resultado do backend, fonte e cobertura do calendário |
| Financeiro | Balanço consolidado, tabela descritiva e drawer de recebimento | Período claro, estados completos e confirmação persistida |
| Documentos | Clientes à esquerda e documentos/histórico no detalhe | Paginação/busca, permissão de arquivo e atendimento com responsável |
| Relacionamento | Sugestões à esquerda e edição por cliente | Rascunho, revisão, envio com estados reais e falhas parciais |

Migrar primeiro o shell e uma tela representativa, depois os módulos em fatias
verticais do [plano](implementation_plan.md). Não usar um find/replace global de
cores nem envolver componentes antigos em uma superfície escura para considerar a
migração concluída. Tema claro antigo não serve como especificação de tema claro
novo; essa variante requer tokens e revisão próprios antes de ser anunciada.

Revisar cada tela em desktop (incluindo 1280px), mobile de 360–390px e zoom de 200%,
com teclado, foco no retorno de modais e leitor de tela nos controles relevantes.
Critérios de aceite incluem estados reais e autorização, além do print visual.

## Migração das features

| Área | Situação visual |
| --- | --- |
| Landing e Sobre nós | Referências vigentes da nova UI |
| Autenticação | Cadastro/recovery e e-mails revisados e aprovados; preservar a composição dos campos e o alinhamento à esquerda |
| Calendário | Primeira implementação Prisma: semana/mês e detalhes flutuantes; revisão visual desktop/mobile pendente |
| Prazos | Calculadora Prisma com formulário lateral, faixa de dias e resultado pela API; cobertura oficial ainda não verificada |
| Documentos | Esteira Prisma de atendimentos abertos; acervo permanente separado em Clientes |
| Clientes e Relacionamento | Lista/cadastro e composição separados em rotas próprias, seguindo a referência da landing |
| Financeiro | Prisma: Visão geral com balanço; Recebimentos/Despesas com listas próprias; PF/PJ, status visuais, PDF anual/por intervalo e painel lateral |
| Dashboard | Composição legada; migração por feature pendente |
| Sidebar e header internos | Shell Prisma com navegação compartilhada, menus e três modos de sidebar |

Ao migrar uma feature:

1. Consultar landing, Sobre nós e as demonstrações pertinentes.
2. Adaptar tipografia, superfícies, hierarquia, navegação e controles à tarefa operacional.
3. Preservar regras de negócio, validações, estados e integrações existentes.
4. Extrair componentes e tokens compartilhados quando houver uso real, evitando copiar CSS institucional inteiro para cada feature.
5. Conferir desktop, mobile, teclado, movimento reduzido e estados de carregamento, vazio, erro e sucesso.

As imagens em `references/` são referências históricas da PoC. Em decisões de identidade visual, prevalecem as páginas institucionais atuais e este documento.

## Tokens operacionais Prisma

A primeira fatia usa `.prisma-theme` em `styles/prisma.css`: canvas `#151515`,
moldura superior/lateral `#111111`, superfície `#202020`, borda `#343434`, texto próximo de
`#e6e6e3`, secundário `#aaaba7` e foco verde acinzentado. Manrope, raio de 7px,
marca de 26px e wordmark de 25px seguem o protótipo aprovado. Os tokens HSL
alimentam os componentes shadcn existentes. Portais recebem a mesma classe
explicitamente, preservando o tema fora da árvore visual do shell. Landing e
páginas de autenticação mantêm os próprios estilos.

Botões, menus, avatar, checkbox, Sheet, Dialog, Input e Popover ficam em
`features/ui`; componentes novos usam Ionicons de `react-icons/io5` por padrão, com Lucide nas exceções documentadas. A agenda não
reutiliza o visual de GlassPanel. Alternativas claro/preto do protótipo ainda não
são temas operacionais implementados. A aplicação de tokens nos módulos legados
não conclui sua migração visual.

A inspeção visual em navegador e os prints desktop/mobile desta fatia permanecem
pendentes: a sessão de implementação não disponibilizou acesso ao navegador.
Os testes DOM não substituem essa revisão.


### Moldura integrada do shell

Topo e lateral compartilham `--shell-background` e não têm divisor entre si.
O conteúdo operacional fica numa superfície com borda discreta e raio de 16px
(14px em telas menores), com respiro lateral/inferior. A lateral expandida usa
224px e o trilho retraído 64px. A organização fica no rodapé da sidebar,
inclusive no modo retraído e no drawer mobile. No trilho, marca, organização e links usam alvos de
44px centralizados no mesmo eixo. O toggle usa `PanelLeft` do Lucide, com tamanho de 22px e `strokeWidth={1.5}`,
sem rotações ou traços acrescentados. O símbolo permanece constante nos três modos,
com rótulo acessível indicando o estado e a próxima ação.

Ionicons permanece como biblioteca principal do shell e do calendário Prisma.
Lucide é a biblioteca complementar para símbolos sem equivalente adequado no
Ionicons. Componentes legados, landing e autenticação ainda precisam de revisão
por tela para aplicar essa escolha de modo consistente.


No autohide, o painel revelado usa a mesma moldura dos modos fixo e retraído,
sem divisória vertical nem sombra própria. Durante a abertura, o workspace
acompanha a largura do painel para manter o canto arredondado do conteúdo visível;
ao ocultar, a área de conteúdo recupera o recuo esquerdo de 10px. Em telas menores,
permanece o drawer mobile e o recuo de 8px.


A navegação lateral e o breadcrumb do topo usam 14px; a organização usa 13px.
Para contas `ADMIN`, a organização exibida é Diafanís, tanto na lateral quanto
no menu da conta. Os demais perfis continuam exibindo o escritório da sessão.
Essa apresentação não altera o vínculo de escritório nem as permissões da API.


### Biblioteca complementar de ícones

| Opção | Avaliação para o projeto |
| --- | --- |
| [Lucide](https://lucide.dev/icons/panel-left) | Escolhida: já instalada, possui o PanelLeft exato da referência e permite ajustar o traço para combinar com os contornos do Ionicons. |
| [Phosphor](https://github.com/phosphor-icons/react) | Alternativa com vários pesos; não adotada nesta etapa, pois acrescentaria outra dependência sem necessidade para o caso atual. |

Consultar primeiro Ionicons; usar Lucide quando faltar uma representação semântica
adequada. Preferir imports nomeados, mesma cor/tamanho dos ícones vizinhos e traço
de 1.5 no Lucide para esta linguagem outline. Não compor ícones com linhas em CSS
nem girar símbolos de outro significado para contornar lacunas do catálogo.
Novas exceções devem registrar componente e finalidade; a primeira é PanelLeft,
para alternar os três modos da sidebar, mantendo o mesmo desenho entre modos.

### Contexto de mês no calendário

O título capitaliza apenas a inicial do mês (ex.: Novembro de 2026), preservando
o formato pt-BR. Na visão do mês atual, dias adjacentes têm fundo #0d0d0d e
números #8c8e87. Em outros meses, todos os dias usam a mesma apresentação,
inclusive os que completam a grade. Não há abreviações de mês nas células.
Eventos e criação nesses dias continuam acessíveis. O dia atual é destacado
apenas na visão do próprio mês atual.


### Cadastro de eventos

O seletor de tipo usa menu radio shadcn/Radix com ícone por categoria e rolagem
interna limitada à área disponível da tela. O catálogo e as fontes da pesquisa
estão em [Tipos de evento](calendar_event_types.md). Os mesmos ícones aparecem
nos detalhes do compromisso. A balança jurídica usa Scale do Lucide.

A toolbar não exibe mais o botão Hoje; a grade preserva o destaque do dia atual.
Novo evento fica branco, com texto/ícone escuros, no hover e no foco de teclado.


### Eventos de dia todo na semana

Eventos de dia todo ficam numa faixa horizontal abaixo das datas e acima da
linha de horários. As colunas dos sete dias mantêm larguras iguais. Eventos de
dia todo empilham por dia; listas maiores que duas linhas têm rolagem interna.
Eles não dividem a largura da coluna com eventos temporizados.
Os blocos usam fundo discreto, borda suave e título com até duas linhas.
Conflitos ocupam um resumo na largura inteira do dia, com títulos empilhados e
quantidade excedente. O clique abre a lista de todos os eventos; cada item abre
seus próprios detalhes. Compromissos isolados preservam título e horário.
Ícones, descrição,
responsável e ações ficam nos detalhes flutuantes ao clicar.

A grade aparece imediatamente ao navegar, com um indicador discreto junto ao
mês enquanto os eventos são carregados. O estado vazio só é anunciado após uma
resposta válida; uma falha HTTP continua sendo apresentada como erro.

### Transição entre períodos

A troca de semana/mês usa Motion (pacote framer-motion já instalado), em
CalendarTransition: entrada de 180ms com rotação Y de até 6° e deslocamento de
12px conforme a direção das setas. A troca de modo usa apenas um fade curto.
O primeiro desenho não anima. `prefers-reduced-motion` desativa rotação,
deslocamento e transição. Não há espera por animação de saída nem por resposta
HTTP, e a chegada dos eventos não repete a rotação. Somente a grade é animada;
toolbar, foco dos controles e moldura permanecem estáveis.


### Financeiro Prisma

No financeiro, as ações principais do cabeçalho têm dimensões iguais. A navegação
mensal usa somente duas setas e bloqueia o futuro; o menu de saltos lista meses
recentes, limitado a 288px com rolagem. O gráfico de evolução usa áreas/curvas
Recharts neutras, traço contínuo para quitados e tracejado para projeção com valores
em aberto. Motion anima entrada e atualização, respeitando movimento reduzido.

### Clientes, Relacionamento e Equipe

Clientes (`/clients`) usa `IoPeopleOutline`; Relacionamento (`/messages`) usa
`IoChatbubblesOutline`; Equipe usa `IoIdCardOutline`. Navegação desktop/mobile,
dashboard, cabeçalhos e demonstração da landing seguem esses significados.

Clientes segue a composição da tabela Prisma do Financeiro: tipografia de
12–13px, cabeçalhos neutros, linhas com divisores mínimos, hover discreto, ícones
Ionicons para pessoa/empresa, contato e localidade e menu de ações por registro.
Colunas: cliente e tipo, CPF/CNPJ, telefone de contato e cidade/UF. Nascimento não
ocupa a tabela. Busca e botão Filtros ficam juntos na barra da tabela; tipo, cidade
e estado ficam reunidos no mesmo popover. Não exibir checkbox sem operação em massa correspondente.

No celular, documento é agrupado com a identidade e cidade/UF com o telefone,
sem rolagem horizontal da página. Nome e linha abrem overview em drawer lateral,
com documento, contato, endereço completo e datas do cadastro. As ações do
overview têm larguras iguais e a mesma altura. Editar alterna o
conteúdo do mesmo drawer. O formulário diferencia PF/PJ e agrupa o endereço
(CEP, logradouro, número, complemento, bairro, cidade, UF) em seção própria.
Dados de aniversário permanecem opcionais e complementares apenas para PF.

Relacionamento mantém sugestões e lista à esquerda, composição à direita, sem
divisórias estruturais. No celular, lista e editor alternam conforme a seleção,
com retorno explícito à lista. Sugestões só aparecem quando existem, sem repetir
o cliente. WhatsApp é a ação principal; Copiar usa ícone com rótulo acessível.
O bot usa `Bot` do Lucide nas ações desabilitadas do editor e de Enviar sugestões
do dia; esta fica junto à seção de sugestões e só aparece quando existem sugestões. Não exibir previsão de disponibilidade, blocos promocionais ou explicações
permanentes de envio. Cadastro e edição pertencem somente à tela Clientes.

### Documentos e acervo do cliente

Documentos (`/triage`) usa `IoFolderOutline` e split-view para atendimentos abertos,
sem cadastro ativo de triagens. Solicitaram ajuda tem prioridade; o detalhe mantém
resumo, documentos da coleta, revisão e Assumir atendimento, com transição para o
WhatsApp respeitando movimento reduzido. Arquivos históricos e clientes sem coleta
não aparecem nessa fila.

Em Clientes, Documentos abre o acervo dentro do próprio drawer, com o nome do
cliente preservado no cabeçalho. O menu da tabela abre esse mesmo acervo, sem
navegar à triagem. Busca por arquivo/tipo, prévia, download e anexo arrastável
atendem à consulta posterior dos arquivos. Não há ações de bot, intervenção ou
revisão nessa área. Voltar à visão geral mantém o contexto do mesmo cliente.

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

## Movimento, responsividade e acessibilidade

- Reservar efeitos de luz, prisma e cenas animadas para contextos em que contribuam para a comunicação.
- Nas features, priorizar feedback curto e previsível, sem atrasar ações ou prejudicar leitura e foco.
- Respeitar `prefers-reduced-motion`, oferecer conteúdo legível sem animação e liberar recursos de efeitos ao desmontar componentes.
- Preservar foco visível, navegação por teclado, rótulos de formulário e contraste legível.
- Adaptar grids, navegação e espaçamentos ao conteúdo e à largura disponível. Os breakpoints institucionais não constituem uma especificação automática para tabelas e calendários.
- Manter controles de toque confortáveis e evitar rolagem horizontal da página; tabelas podem ter sua própria área de rolagem quando necessário.

A identidade institucional atual é escura independentemente do tema global. O suporte claro/escuro das features anteriores existe, mas ainda não há uma especificação consolidada da nova identidade em tema claro.

## Migração das features

| Área | Situação visual |
| --- | --- |
| Landing e Sobre nós | Referências vigentes da nova UI |
| Autenticação | Já incorpora elementos da marca; deve ser conferida junto às referências principais |
| Dashboard, calendário, prazos, triagem, mensagens e financeiro | Migração visual pendente; não usar como referência estética para novas telas |
| Sidebar e header internos | Estrutura existente a adaptar à nova identidade |

Ao migrar uma feature:

1. Consultar landing, Sobre nós e as demonstrações pertinentes.
2. Adaptar tipografia, superfícies, hierarquia, navegação e controles à tarefa operacional.
3. Preservar regras de negócio, validações, estados e integrações existentes.
4. Extrair componentes e tokens compartilhados quando houver uso real, evitando copiar CSS institucional inteiro para cada feature.
5. Conferir desktop, mobile, teclado, movimento reduzido e estados de carregamento, vazio, erro e sucesso.

As imagens em `references/` são referências históricas da PoC. Em decisões de identidade visual, prevalecem as páginas institucionais atuais e este documento.

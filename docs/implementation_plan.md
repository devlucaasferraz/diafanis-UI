# Plano de implementação — da demonstração à operação

Referência: 29/11/2026. Status inicial de todas as entregas abaixo: **planejada**.
Base: [arquitetura atual](architecture.md), [system design alvo](system_design.md) e [design system](design_system.md).

Não é um cronograma prometido. As fases têm dependências e critérios de saída; estimativas e responsáveis entram após divisão em PRs. Não existe integração WhatsApp externa, confirmado pelo produto. A seleção e o provisionamento do canal não bloqueiam agenda, prazos, financeiro ou documentos manuais.

## O que as cenas exigem de verdade

| ID | Cena/ação da landing | Aproveitar hoje | Trabalho para chegar ao produto | Aceitação observável |
| --- | --- | --- | --- | --- |
| CAL-01 | Semana com compromissos e navegação | CRUD `/api/eventos/` | Semanas, meses, lista, datas dinâmicas, filtros e API na UI | Evento salvo aparece após recarregar e em outra sessão autorizada; nenhum dado de outro escritório |
| CAL-02 | Abrir audiência com cliente, responsável e local | `Evento` tem responsável/processo, `EventDialog` existe | Cliente/local, edição, validação de intervalo, concorrência | Alterações persistem e conflito não sobrescreve edição silenciosamente |
| CAL-03 | Preparar lembrete da audiência | `Mensagem` e modelos existem | Relação com evento, rascunho e revisão; cancelar lembretes obsoletos | Preparar cria rascunho; não mostra enviado; mudar evento atualiza/invalida a sugestão |
| PRA-01 | Escolher calendário local | CRUD de comarcas/feriados | Catálogo operacional e fontes revisadas; mapear opções da demo a IDs reais | Cada comarca habilitada tem cobertura identificável; ausência de fonte aparece explicitamente |
| PRA-02 | Calcular com fim de semana e suspensão, abrir memória | Serviço de cálculo e `/api/prazos/simular/` | Conectar UI, detalhamento diário e versão/cobertura; resolver divergências dos testes | Casos homologados por comarca, virada de mês/ano e suspensão; resultado não vem de constante da demo |
| PRA-03 | Adicionar e editar evento do prazo | Prazo já sincroniza `Evento` no servidor | Confirmação idempotente, campos compatíveis, UI consulta agenda real | Repetir confirmação não duplica; edição preserva regras e evento acompanha o prazo |
| FIN-01 | Tabela por cliente, tipo, vencimento e situação | CRUD de faturas integrado na UI | Visual novo, filtros/paginação no servidor, normalização completa | Estados `PAGO/PENDENTE/VENCIDO/CANCELADO` coerentes após recarregar |
| FIN-02 | Registrar recebimento com data e Pix | Fatura guarda data de pagamento | Recebimento integral, método, autor, idempotência, auditoria e estorno | Duplo clique/retry não duplica receita; estorno preserva histórico |
| FIN-03 | “Recebido no mês” e “a receber” mudam após baixa | Totalizadores locais | Agregados da API com critérios de data e moeda definidos | Trocar página da tabela não altera o resumo do mesmo período; despesa/cancelado não inflacionam receita |
| DOC-01 | Lista de clientes e suas coletas | API de clientes/triagens/processos | UI real em duas áreas, busca, estados de coleta e checklist | Selecionar cliente carrega apenas suas coletas e arquivos autorizados |
| DOC-02 | Abrir/baixar documentos aprovados | Upload/download autenticado e aprovação/reprovação | Integrar UI, revisão de arquivos, versões, MIME/tamanho real e quarentena | Prévia/baixar exige sessão e tenant; substituição preserva versão anterior; sem arquivo público |
| DOC-03 | Bot recebe e organiza arquivos | Sessão/checklist inicial e histórico | Canal de entrada, webhook deduplicado, mídia, fluxo determinístico | Mesmo evento reentregue não duplica arquivo; recebido continua distinto de aprovado |
| DOC-04 | Cliente pede ajuda e equipe é avisada | Alerta, `bot_pausado`, notificações internas | Mensagem recebida cria pedido e notificação por destinatário | Pedido visível mesmo após recarregar; confirmar leitura afeta só o destinatário |
| DOC-05 | Pessoa assume e conversa continua | Campos de pausa; não há conversa integrada | Responsável, lock/versão, histórico real, compositor e retomada | Dois operadores não assumem ao mesmo tempo; bot não envia resposta pendente após a tomada |
| REL-01 | Sugestões de aniversário e compromissos | Nascimento em `Cliente`, eventos e modelos no backend | Agenda de sugestões com ocorrência única, fuso e preferências | Não sugere duplicado nem evento cancelado; contato sem telefone não entra no lote |
| REL-02 | Modelo e texto personalizados por cliente | CRUD de modelos e `usar-modelo` | Editor real e snapshot aprovado por mensagem/destinatário | Revisão salva texto exato; editar modelo depois não muda um envio aprovado |
| REL-03 | Envio individual e “enviar restantes” | `enviar` atual é simulado | Outbox, worker, provedor, tentativas e recibos | Lote exclui o já enviado; timeout não vira sucesso nem reenvio cego; falha parcial fica explícita |
| BAS-01 | Cliente compartilhado entre módulos | `Cliente`/`Processo` e APIs existentes | Cadastro dedicado e seletores compartilhados com busca | Mesmo cliente em agenda, coleta, mensagens e fatura; sem cadastros locais paralelos |
| BAS-02 | Visão geral útil para o escritório | Dashboard de atalhos | Indicadores reais, tarefas do dia e alertas | Números reconciliam com módulos e obedecem perfil/fuso; sem métricas fixas |

A animação da tela externa de WhatsApp é intenção de continuidade do atendimento, não obrigação de clonar a interface da Meta. A integração inicial deve funcionar na plataforma; abrir aplicativo externo só se houver contrato de sincronização comprovado.

## Fases e dependências

```mermaid
flowchart TD
  F0[F0: contratos e base visual] --> F1[F1: clientes, agenda e prazos]
  F1 --> F2[F2: financeiro e documentos manuais]
  F1 --> F3[F3: outbox e canal WhatsApp]
  F2 --> F4[F4: coleta e atendimento humano]
  F3 --> F4
  F1 --> F5[F5: sugestões e lembretes reais]
  F3 --> F5
  F2 --> F6[F6: visão geral e homologação]
  F4 --> F6
  F5 --> F6
```

### F0 — contratos e base visual

- **BASE-01:** inventário visual de shell, tabelas, formulários e estados; tokens semânticos neutros e primitives reutilizáveis. Primeiro PR: shell/tema e uma tela operacional representativa, mantendo comportamento. Prints desktop/mobile para revisão.
- **BASE-02:** alinhar DTOs reais com tipos da UI; documentar paginação, filtros, erros, datas, dinheiro e concorrência em OpenAPI. Não adicionar uma biblioteca de cache apenas por antecipação; usar primeiro o cliente HTTP existente.
- **BASE-03:** separar demonstrações e runtime. Mocks ficam em fixtures/testes/landing; nenhuma falha HTTP pode carregar dados fictícios e parecer sucesso. Remover badge fixo de calendário no shell.
- **BASE-04:** manter convenção de commits e PRs atômicos em ambos os repositórios; registrar cada entrega e evidência no checklist abaixo.

**Saída:** shell revisável com Manrope/tons neutros, contratos dos primeiros recursos e nenhuma alteração funcional oculta numa troca global de CSS.

### F1 — primeiro fluxo operacional completo

- **CLI-01:** cadastro/listagem/detalhe de clientes e processos reaproveitando a API; navegação por cliente e identificação única entre módulos. Nascimento e telefone opcionais/validados conforme domínio, sem inventar contato para permitir envio.
- **CAL-01/CAL-02:** integrar agenda e responsáveis; semana/mês/lista, intervalo, criação e edição persistidas, sem mês fixo ou agenda em localStorage. Uma tela semanal precisa corresponder à linguagem da cena, com densidade operacional.
- **PRA-01/PRA-02:** corrigir/homologar o motor existente e cadastrar fontes do calendário. Backend é o único motor da UI operacional. Não habilitar comarca sem declarar cobertura.
- **PRA-03:** simular → revisar → persistir prazo/evento → abrir no calendário; tratar retries, edição/cancelamento e autoria. Definir idempotência no contrato antes da confirmação.

**Saída:** cliente → processo → prazo → evento funciona entre sessões do mesmo escritório. Isso é a primeira fatia vertical; o bot não é necessário para entregá-la.

### F2 — financeiro e documentos que já podem funcionar sem bot

- **FIN-01/02/03:** preservar CRUD, migrar visual, acrescentar recebimento/estorno e totais do período. Tratar o valor decimal e impedir baixa duplicada. Não integrar banco, cartão ou gerar cobrança Pix neste ciclo.
- **DOC-01/02:** conectar triagem, upload, aprovação, reprovação, download e histórico existentes; construir navegação por cliente. Garantir arquivos privados e política de backup/restore, revisão de mídia e retenção antes de dados reais.
- **DADOS-01:** inventariar registros de mensagem/triagem marcados como enviados por simulação. Não migrar esses campos para “entregue”; preservar o legado como sem evidência de entrega.

**Saída:** financeiro e documentos manuais reais, sem confirmação fictícia de WhatsApp. As rotas simuladas precisam ser bloqueadas ou identificadas como simulação até a mudança de contrato em F3.

### F3 — infraestrutura de mensagens e escolha do canal

- **CANAL-01:** selecionar API oficial/provedor com suporte a números por escritório, webhooks verificáveis, mídia e atendimento humano; levantar acesso, limites, regras de conteúdo e custo. Dependência externa explícita; ainda não há fornecedor definido ou contratado.
- **ASYNC-01:** implementar outbox e worker com lease/retentativas/observabilidade/recuperação; testar reserva concorrente, rollback e queda após aceitação externa. Proposta inicial usa PostgreSQL na EC2, com escritórios habilitados por lista explícita no deploy e contexto RLS por escritório; validar throughput antes da habilitação.
- **CANAL-02:** credenciais por canal, webhook com assinatura, deduplicação e resolução segura do tenant. O usuário não consegue cadastrar o mesmo canal em escritórios diferentes ou forjar o destino.
- **ENVIO-01:** substituir `Mensagem.enviar` simulado por enfileiramento e status real, mantendo compatibilidade de forma explícita. Testar provedor indisponível, timeout incerto, reentrega e eventos fora de ordem.

**Saída:** mensagem de homologação para destinatário autorizado, ID externo e recibo observável, sem envio em massa. Não declarar entregue com base apenas em HTTP 200/202 da aplicação.

### F4 — coleta por bot e passagem para humano

- **DOC-03:** checklist, associação de arquivos recebidos e solicitação de reenvio; máquina de estados determinística e validação humana dos documentos.
- **DOC-04/DOC-05:** pedido de ajuda, notificação interna, assumir/liberar atendimento, histórico e compositor; exclusão mútua bot/humano e comportamento de tarefas já enfileiradas.
- **OPS-01:** definir regra de sessões simultâneas por cliente/canal; associação a processo deve ser explícita se houver mais de um possível. Recebimento ambíguo vai para revisão humana.

**Saída:** cliente envia documento → equipe confere → cliente pede ajuda → uma pessoa assume → bot fica pausado. Fluxo reproduzível com queda/retry e isolamento entre escritórios.

### F5 — relacionamento e lembretes

- **REL-01:** sugestões diárias por aniversário/evento; idempotência da ocorrência, fuso, preferências e cancelamento. Definir regra de aniversário em 29/02 na configuração/requisito.
- **REL-02:** modelos internos, personalização e aprovação do texto. Validar elegibilidade e regras do canal antes do enqueue; um modelo do sistema não é automaticamente um template do provedor.
- **REL-03/CAL-03:** envio individual, lote de restantes e lembretes ligados ao evento; progresso por destinatário, falhas parciais, cancelamento de agendados e auditoria.

**Saída:** preparar lembrete no calendário e personalizar aniversário geram mensagens reais rastreáveis; reenviar um lote não repete destinatários já processados.

### F6 — visão geral e homologação final

- **BAS-02:** indicadores e tarefas do dia a partir de agregados reais; esconder valores financeiros de quem não possui acesso, inclusive no payload.
- **QA-01:** executar os cinco roteiros da landing com dois escritórios e perfis distintos, observando a persistência e os efeitos externos autorizados.
- **OPS-02:** restore de banco+arquivos, falha e retomada do worker, entrega desconhecida, expiração de credencial e observabilidade. Definir metas e alertas a partir da carga medida.

**Saída:** demonstração e plataforma representam as mesmas capacidades, com estados reais de vazio, carregamento, indisponibilidade e erro.

## Contratos a detalhar antes de implementar

| Área | Contrato existente | Proposta de evolução — ainda não disponível |
| --- | --- | --- |
| Agenda | `/api/eventos/` e `/api/auth/colaboradores/` | Filtros de intervalo explícitos, cliente/local, precondição de atualização e lembretes ligados ao evento |
| Prazos | `/api/comarcas/`, `/api/feriados/`, `/api/prazos/`, `/api/prazos/simular/` | Cobertura, fonte, versão e trilha diária; confirmação idempotente sem criar evento separado na UI |
| Financeiro | `/api/faturas/` | Resumo por período e ações/recursos de recebimento e estorno, com idempotência |
| Documentos | `/api/triagens/`, `/api/documentos/`, `/api/processos/`; ações de upload/download e revisão | Checklist/versões/mídia segura e visualização por cliente; preservar acesso privado |
| Relacionamento | `/api/mensagens/`, `/api/mensagens/modelos/`, `usar-modelo`, `enviar` | Sugestões, agendamentos e lote; novo estado e resultado assíncrono de `enviar` |
| Atendimento e canal | Sem integração | Canal/conversas/mensagens recebidas, assumir/liberar e webhook verificado; URLs finais definidas no OpenAPI |
| Visão geral | Sem agregado gerencial | Totais e tarefas por escritório/perfil/período sem expor financeiro a assistente |

## Critério de conclusão por entrega

- Contrato, dados persistidos, estados de UI e permissões estão no mesmo PR ou em uma sequência explicitamente compatível.
- Não há fallback para mock no caminho operacional, data fixa de demonstração ou confirmação de envio inventada.
- Testes cobrem resultado de domínio e falha relevante: 401/403, `read` sem escrita, tenant adversário, concorrência, idempotência e indisponibilidade quando aplicável.
- Prints desktop/mobile, teclado, foco, contraste e texto conciso conferidos; a troca visual preserva fluxos aprovados de autenticação.
- Migration aditiva/backfill/rollback definidos para cada mudança persistente. Só remover campo ou contrato depois de migrar os leitores.
- Deploy direto do Workers e imagem da API identificados; rollback inclui compatibilidade de schema e da fila. Envio iniciado não é desfeito por restaurar uma imagem.
- Documentação distingue implementado de proposto. O PDF antigo de requisitos é histórico e não comprova funcionamento.

## Corte recomendado para começar

Abrir BASE-01 com shell e tokens, seguido de CLI-01 e CAL-01/CAL-02. Enquanto a agenda se integra, homologar PRA-01/PRA-02. Publicar a primeira fatia somente quando cliente → prazo → calendário persistir de ponta a ponta. F2 vem em seguida; a escolha do canal pode avançar em paralelo sem atrasar esse núcleo.


## Entrega parcial na branch `feature/new-ui-migration`

- BASE-01/BASE-03: shell Prisma modular e tokens operacionais isolados; navegação
  única desktop/mobile, RBAC preservado, badge fixo removido e notificações HTTP.
- CAL-01/CAL-02, parcial: semana/mês, intervalo atual, geometria por minutos,
  sobreposições, detalhes flutuantes, responsável real e criação via API. Removida
  a dependência operacional de setembro/2026 e localStorage.
- Pendentes: revisão visual e prints desktop/mobile, edição/exclusão, visão de
  lista, vínculo e exibição de cliente/local no contrato, fuso por escritório e
  preparação/envio de lembretes. Não considerar F1 concluída nem publicada.


## Calculadora de prazos — entrega de 30/11/2026

- PRA-02/PRA-03 parciais: composição Prisma semelhante à landing, comarcas reais
  TJPE/TJBA, simulação no backend, representação dos dias e salvamento do prazo
  com evento vinculado. Removidos cálculo local e agenda em localStorage.
- A UI usa o contrato existente; fonte/cobertura oficial, versão do motor,
  homologação das divergências, vínculo de processo na UI e confirmação
  idempotente ainda estão pendentes. Não considerar F1 concluída.
- Escopo do piloto confirmado: TJPE e TJBA, começando por Petrolina e Juazeiro.
  Fonte, versão e fluxo proposto: [calendários judiciais](judicial_calendar_sync.md).


## Histórico: bloqueio provisório — 30/11/2026 (substituído)

Atualização e cobertura verificáveis dos calendários são requisitos críticos.
A UI teve um bloqueio provisório de adição à agenda, posteriormente removido pela
decisão de entrega simplificada registrada na seção seguinte.
O bloqueio de cobertura no backend, a coleta monitorada e a homologação ainda não
estão implementados. Não publicar o fluxo como calculadora jurídica pronta.
Critérios completos: [calendários judiciais](judicial_calendar_sync.md#requisito-crítico-de-liberação--30112026).


## Ajuste de escopo para apresentação de 01/12/2026

Por decisão do produto, priorizar cálculo e persistência com a base manual de
2026 para Petrolina/TJPE e Juazeiro/TJBA, sem selo na UI. Removido o bloqueio
provisório de adição à agenda. Sincronização automática e os controles completos
de cobertura, monitoramento e homologação são a etapa posterior. Esta alteração
não afirma cobertura integral de atos extraordinários nem atualiza produção.


## Gestão financeira — implementação em branch (01/12/2026)

FIN-01/FIN-02 parciais: nova composição Prisma, totais mensais por data de
pagamento/vencimento, receitas e despesas separadas e confirmação manual integral
com enum de forma de pagamento. Preservados clientes/processos existentes e
permissões. Cadastro de clientes será entregue na Gestão de clientes.

O contrato adiciona um campo nullable na fatura e exige forma nos novos pagamentos;
legacy sem forma continua legível/editável. Não há processamento bancário, parcelas,
histórico de recebimentos, idempotência de provedor ou estorno financeiro.
Publicação depende de revisão dos PRs e rollout API/migration → frontend.


A revisão financeira desta branch acrescenta balanço consolidado (recebimentos
quitados menos despesas quitadas, com valores em aberto separados), identificação
PF/PJ na tabela e exportação PDF de todo o período pela API. Cadastro geral de
clientes permanece fora desta tela; o contrato da API foi ampliado para PJ/CNPJ.
Publicação pendente de revisão e atualização coordenada de dependências/migrations.

A composição atual separa Visão geral, Recebimentos e Despesas. O seletor mensal
mantém apenas o dropdown, e as colunas ficam à esquerda com centralização vertical.
O PDF exige ano completo ou intervalo de datas inclusivo, escolhido em painel
próprio e independente do mês consultado na plataforma. Consulta sem período e
`mes=all` são rejeitadas pela API; `mes=AAAA-MM` permanece limitado ao mês.

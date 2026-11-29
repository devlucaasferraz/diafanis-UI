# System design — plataforma Diafanís

Data de referência: 29/11/2026. **Arquitetura alvo proposta**, ainda não implementada por este documento.
O [estado atual](architecture.md) descreve o que funciona hoje; o [plano de implementação](implementation_plan.md) define as entregas.

## Direção do produto

A plataforma deve realizar os cinco fluxos apresentados em `FeaturePreviews.tsx` e `SolutionScene.tsx`: calendário, prazos, financeiro, documentos com atendimento humano e gestão de clientes com mensagens. Landing, Sobre nós e autenticação aprovada orientam a identidade visual. Datas, pessoas, pagamentos, feriados e confirmações das cenas são exemplos, não dados de operação.

A experiência principal é uma sequência contínua: cadastrar cliente → relacionar processo e responsável → organizar documentos → acompanhar compromissos e prazos → preparar comunicações → registrar honorários. Cliente, processo e escritório precisam ter a mesma identidade entre módulos.

A primeira entrega operacional não depende de bot ou IA: cadastro real de clientes, agenda persistida e prazos integrados já resolvem uma parte do fluxo. Recursos externos entram em fases próprias, sem apresentar simulação como envio real.

## Decisões e limites

| Decisão | Estado | Consequência |
| --- | --- | --- |
| Landing e autenticação como linguagem visual, adaptada ao trabalho diário | Direção definida pelo produto | Manrope, superfícies neutras, títulos e textos à esquerda, pouco texto e cor semântica |
| PostgreSQL como fonte dos dados operacionais | Já implementado no backend; falta integrar módulos da UI | Nada de clientes, documentos ou agenda de produção em mocks/localStorage |
| Django/DRF como monólito modular | Manter | Evoluir os apps existentes; não dividir em microserviços agora |
| OAuth por cookie/Bearer, escopos, RBAC e RLS cumulativos | Já implementado | Novos recursos mantêm as quatro camadas, inclusive workers e webhooks |
| Templates de e-mail no backend e Resend SMTP | Decisão mantida | E-mail de autenticação permanece separado dos modelos de mensagens do cliente |
| Execução assíncrona com outbox durável em PostgreSQL e worker separado na EC2 | Proposta para a primeira integração externa | Evitar broker adicional inicialmente; validar capacidade e operação antes de habilitar envios |
| API oficial ou provedor autorizado de WhatsApp | Integração inexistente, confirmado pelo produto; provedor pendente | Não presumir que automação de WhatsApp Web, QR ou link `wa.me` integra a conversa |
| Migração visual e funcional por módulo | Proposta de execução | Cada módulo publicado tem dados reais e estados completos, sem uma troca global de CSS |

Não entram no primeiro ciclo: cobrança bancária/Pix automático, sincronização Google Calendar, captura automática de tribunais, IA/OCR decisória, contabilidade completa ou nova plataforma de hospedagem. São possíveis expansões, não capacidades necessárias para realizar as cenas atuais.

## Arquitetura de execução

```mermaid
flowchart LR
  Browser[Navegador] --> UI[Cloudflare Workers: assets React]
  Browser --> API[EC2: Nginx e Django/DRF]
  API --> DB[(PostgreSQL: domínio e RLS)]
  API --> Files[Mídia privada: volume atual]
  API --> SMTP[Resend SMTP: autenticação]
  API -. transação de domínio e outbox proposta .-> DB
  Worker[Worker proposto: mesma imagem Django] -. reserva tarefas e aplica contexto tenant .-> DB
  Worker -. envio e download de mídia .-> Provider[WhatsApp: provedor a definir]
  Provider -. webhook autenticado .-> API
  API -. evento persistido e deduplicado .-> DB
```

Linhas pontilhadas representam componentes ou fluxos propostos. Atualmente não existe worker, canal WhatsApp ou pipeline de webhook nestes repositórios. A API e o banco continuam na EC2; o frontend continua com deploy direto no Workers. Publicar uma branch não substitui o deploy.

O volume privado e o download autenticado já existem. Antes de uso com clientes reais, documentar e testar backup/restore desse volume junto ao banco. Object storage privado pode substituir a implementação de arquivos depois, mantendo o contrato de autorização; não é pré-requisito para integrar a tela de documentos.

## Organização por domínio

| Domínio | Reaproveitar | Complementar |
| --- | --- | --- |
| Identidade e escritório | `Usuario`, `Escritorio`, `ConviteEscritorio`, OAuth, confirmação e trial | Configurações do escritório e do canal, fuso, limites operacionais |
| Clientes e processos | `Cliente`, `Processo`, endpoints existentes | Interface dedicada, busca e paginação, dados de contato, vínculo com eventos, preferências de comunicação |
| Agenda | `Evento`, filtros e CRUD | Cliente/local do evento, visão semanal/mensal/lista, controle de atualização concorrente, lembretes |
| Prazos | `Comarca`, `FeriadoSuspensao`, `PrazoProcessual`, memória e sincronização com `Evento` | Calendário com procedência e cobertura, trilha diária do cálculo, versão das regras, homologação |
| Financeiro | `Fatura`, CRUD, data de pagamento | Registro explícito de recebimento e estorno, método, agregados por período, estados coerentes |
| Documentos | `Documento`, `SessaoTriagem`, `HistoricoTriagem`, upload/download | Checklist obrigatório, versões de arquivo, vínculo de atendimento, validação e varredura de mídia |
| Relacionamento | `ModeloMensagem`, `Mensagem`, `Notificacao` | Sugestões do dia, rascunho revisado, tentativas e estado real de entrega |
| Atendimento | Campos de triagem `bot_pausado` e alerta | Conversa persistida, canal do escritório, responsável, histórico e exclusão mútua bot/humano |
| Execução e auditoria | Contexto RLS existente | Outbox, recebimento de webhook, tentativas, idempotência e auditoria das ações sensíveis |

### Modelo de dados proposto

Os nomes abaixo são propostas, não tabelas existentes nem migrations prontas.

- `CanalComunicacao`: escritório, provedor, identificador externo do número/canal, configuração e referência ao secret. O telefone do cliente não determina sozinho o tenant.
- `Conversa` e `ItemConversa`: canal, cliente, sessão de triagem opcional, responsável, modo `BOT/HUMANO`, versão, IDs externos e histórico recebido/enviado.
- `SugestaoMensagem`/`Lembrete`: cliente, evento ou ocasião, agendamento, fuso e chave única de ocorrência. Reutilizar `Mensagem` como conteúdo revisável; separar seu estado de despacho do estado da sugestão.
- `TentativaEnvio`: mensagem, provedor, ID externo, timestamps, resultado e erro sanitizado. `enviado` atual precisa de migração sem transformar registros simulados em comprovantes de entrega.
- `OutboxEvent` e `WebhookReceipt`: escritório, chave idempotente, payload mínimo, agendamento, tentativas, lease e estado. Índices para reserva de trabalho e retenção definida.
- `RecebimentoFatura`: fatura, valor decimal, data, método, autor e estorno referenciado. Primeiro ciclo permite recebimento integral; parcelamento/pagamento parcial exige regra própria antes de habilitar.
- Evoluções em `Evento`: cliente e local para reproduzir a audiência da demo; em `Documento`: versão, MIME verificado, tamanho em bytes e estado de segurança; em feriados: fonte, publicação, revisão e período coberto.

Entidades operacionais novas recebem `escritorio_id`, políticas RLS e validação de todas as relações entre tenants. Dados de provedores e credenciais são separados dos payloads visíveis ao navegador. Unicidades importantes incluem canal+ID externo, ocorrência de sugestão e chave de recebimento. Não deduplicar dois clientes de escritórios distintos pelo telefone globalmente.

## Fluxos de ponta a ponta

### Agenda, prazo e lembrete

1. Buscar a agenda por intervalo e responsável, sem datas fixas. O banco é a fonte de verdade; cache do navegador pode acelerar leitura, mas não substituir persistência.
2. Simular o prazo no backend com comarca e dados de entrada. A resposta traz dias incluídos/excluídos, motivos, cobertura da fonte e versão das regras.
3. Confirmar uma única vez: criar o prazo e seu evento na mesma transação. Repetir a confirmação não cria um segundo evento. Eventos vinculados a prazo continuam sendo alterados pelo domínio de prazos.
4. Preparar um lembrete cria um rascunho ligado ao evento; só a revisão e a confirmação enfileiram o envio. Editar/cancelar o evento invalida sugestões e lembretes futuros obsoletos.

O motor existente não é uma certificação de correção jurídica nem uma fonte automática de feriados. Há quatro divergências de expectativas já observadas na suíte de prazos; reproduzir, entender e resolver antes de homologar a calculadora operacional. Não copiar o vencimento fixo da landing como resultado de cálculo.

### Envio durável

```mermaid
sequenceDiagram
  participant U as Equipe
  participant A as API
  participant D as PostgreSQL
  participant W as Worker proposto
  participant P as Provedor
  U->>A: Revisar e confirmar mensagem
  A->>D: Transação: mensagem aprovada + outbox única
  A-->>U: 202: envio enfileirado
  W->>D: Reservar tarefa vencida com lease
  W->>P: Enviar com correlação/idempotência disponível
  P-->>W: Aceitação ou erro
  W->>D: Registrar tentativa e ID externo
  P->>A: Webhook de status
  A->>D: Deduplicar, validar transição e atualizar estado
```

Estados propostos: `RASCUNHO → AGENDADA/ENFILEIRADA → ACEITA → ENVIADA → ENTREGUE → LIDA`, além de `FALHA`, `CANCELADA` e `RESULTADO_INCERTO`. Estado exibido depende da evidência recebida; não inferir leitura nem entrega pela ausência de erro. Os nomes exatos e a disponibilidade dos recibos dependem do provedor selecionado.

A chamada HTTP externa fica fora da transação do banco. Reservar trabalho com lease, limite de tentativas e backoff; recuperar tarefas após queda. Se houver timeout depois de possível aceitação e o provedor não garantir idempotência, registrar resultado incerto e reconciliar antes de repetir. Não prometer entrega exatamente uma vez.

A outbox é gravada na mesma transação da ação. `transaction.on_commit()` pode acordar o worker, mas não substitui a outbox: perder uma notificação em memória não pode perder a tarefa. O worker usa role sem `SUPERUSER/BYPASSRLS`, reserva trabalho por contexto de escritório autorizado e só depois acessa os objetos daquele tenant. No piloto, os escritórios habilitados para o worker vêm de uma lista explícita na configuração de deploy. Percorrer essa lista com distribuição justa, abrir uma transação por escritório, aplicar RLS, reservar tarefas e limpar o contexto ao concluir. A habilitação de novo escritório é auditada; descoberta dinâmica é evolução posterior, sem dar bypass global ao worker.

### Entrada de WhatsApp e coleta

1. Validar assinatura/credencial do webhook, limites e identificador do canal; resolver o escritório por configuração confiável, nunca por `escritorio_id` livre do payload.
2. Persistir recibo deduplicado antes do processamento e responder rapidamente. Reentrega não duplica cliente, mensagem, documento nem sessão.
3. Processar de forma assíncrona: associar contato e conversa, identificar ou criar coleta, solicitar o próximo item e registrar o histórico.
4. Baixar mídia apenas pelas APIs e hosts permitidos do provedor; verificar tamanho e tipo real, colocar em quarentena e liberar depois da verificação. Não fazer fetch de URL arbitrária recebida do cliente.
5. Aprovação/reprovação é humana no primeiro ciclo. Arquivo recebido não significa documento aprovado. Reprovação gera instrução revisável de reenvio e entrega rastreável.

As notificações da plataforma são persistidas por destinatário; inicialmente a UI pode consultar periodicamente com intervalo controlado e refresh ao recuperar foco. WebSocket/SSE só entram se a experiência e a carga exigirem, não como pré-requisito do MVP.

### Assumir atendimento

A transição para humano precisa bloquear a conversa e definir responsável atomicamente. Dois usuários concorrentes não podem assumir silenciosamente a mesma conversa. Pausar o bot invalida respostas automáticas ainda pendentes; o worker revalida modo e versão imediatamente antes do envio. Registrar quem assumiu, quando, motivo e retorno explícito ao bot.

A primeira implementação ocorre na própria plataforma, usando o canal integrado. Abrir uma tela externa do WhatsApp, como na animação, é uma opção de navegação e não prova sincronização, pausa do bot ou histórico. Qualquer coexistência com aplicativo externo depende de capacidade confirmada do provedor.

O bot inicial é um fluxo determinístico de coleta, ajuda e encaminhamento. IA não é requisito para organizar o checklist, e não aprova documentos nem emite orientação jurídica automaticamente.

### Financeiro e relacionamento

Registrar recebimento deve atualizar saldo, estado, histórico e resumo em uma transação. Dinheiro é decimal; recebimentos duplicados ou concorrentes não podem duplicar a receita. Estorno preserva a trilha anterior. Cancelado não pode reaparecer como pendente por normalização da UI.

“Recebido no mês” usa data do recebimento; “a receber no mês” usa vencimento e saldo aberto. Filtros/paginação da tabela não mudam inadvertidamente o total do período. A forma de pagamento registra informação, sem iniciar transação financeira ou gerar Pix.

Sugestões do dia derivam de nascimento do cliente e eventos reais, com regra explícita para fuso, antecedência, aniversário em 29/02, cancelamento e contato indisponível. Alteração do evento, desistência do cliente ou mudança de preferências cancela ocorrências pendentes. Modelos internos personalizáveis não são automaticamente modelos aprovados no canal externo; conteúdo que o provedor não aceitar fica bloqueado para revisão.

## Contratos, operação e segurança

- Manter REST e o cliente HTTP compartilhado. Contratos de novos endpoints, filtros e estados são versionados em OpenAPI antes de conectar a UI. Rotas propostas constam do plano, não devem ser chamadas como se existissem.
- Toda mutação relevante valida versão/concorrência ou chave idempotente. Uma chave só pode ser reutilizada para o mesmo escritório, usuário/ação e payload compatível.
- Paginação e agregados ficam no servidor. Revalidar listas e detalhes após mutações confirmadas; erros preservam o rascunho e não exibem sucesso.
- Definir o fuso do escritório, persistir instantes com timezone e tratar datas civis sem conversão acidental para o dia anterior.
- Logs correlacionam requisição, tarefa, escritório e ID externo sem expor tokens, conteúdo de documentos ou códigos de autenticação. Monitorar atraso da fila, falhas definitivas, webhook inválido, entrega e disponibilidade.
- Novas tabelas e arquivos têm política de retenção e exclusão; acesso e alterações sensíveis deixam auditoria. Critérios e prazos concretos precisam ser definidos antes de receber documentos reais.
- Cada entrega mantém autenticação, escopos por método, RBAC e testes negativos de tenant. Validação de webhook é uma entrada própria autenticada pelo provedor, não uma rota pública sem verificação.
- Configurar novas credenciais apenas quando o provedor for escolhido. Não há autorização implícita neste plano para contratar serviços, cadastrar números ou enviar mensagens a clientes.

## Referências técnicas

Estas fontes orientam a proposta de implementação; não significam que os componentes já foram instalados.

- [Django — transações e callbacks após commit](https://docs.djangoproject.com/en/6.0/topics/db/transactions/): publicação após commit é diferente de persistência durável da tarefa.
- [PostgreSQL — SELECT e SKIP LOCKED](https://www.postgresql.org/docs/17/sql-select.html): possibilidade de consumidores concorrentes em uma fila; não substitui desenho de lease e recuperação.
- [Meta — WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview): integração oficial a validar na seleção de canal, conta e provedor. Capacidade de templates, mensagens livres e coexistência deve ser confirmada nessa etapa.

# Requisitos do produto — Diafanís

Revisão: 29/11/2026. Este é o escopo alvo, não uma lista de funcionalidades já
entregues. A revisão substitui a especificação visual antiga e remove a duplicação
RF08.1/RF08.2. O PDF de mesmo nome é um registro histórico e não foi regenerado.

Documentos relacionados: [estado atual](architecture.md), [design system](design_system.md),
[system design](system_design.md), [entregas e critérios de aceite](implementation_plan.md).

## Visão do produto

Plataforma para escritórios de advocacia que conecta cliente, processo, agenda,
prazo, documentos, atendimento e honorários. A landing demonstra cinco fluxos que
orientam a evolução funcional. Datas, valores, nomes, arquivos e confirmações da
demonstração não constituem dados ou efeitos reais.

A plataforma adota a identidade da landing e da autenticação aprovada: Manrope,
base escura neutra, composição limpa, títulos/textos à esquerda e linguagem breve.
Minimalismo não remove informação necessária para decidir, corrigir erro ou
acompanhar a execução de uma ação.

## Requisitos funcionais

| ID | Requisito alvo | Entregas do plano |
| --- | --- | --- |
| RF01 | Visão geral com prazos próximos, honorários e coletas, respeitando perfil e escritório | BAS-02 |
| RF02 | Agenda do dia com responsável e horário/limite, obtida de dados reais | BAS-02, CAL-01 |
| RF03 | Calendário semanal, mensal e lista; navegação por data, responsável e tipo, sem datas fixas | CAL-01 |
| RF04 | Criar/editar evento com título, descrição, intervalo ou dia inteiro, cliente/processo, responsável e local | CAL-02 |
| RF05 | Eventos simultâneos/overflow acessíveis por detalhe, sem esconder compromissos ou quebrar o layout | CAL-01 |
| RF06 | Simular prazo no backend com comarca, início, quantidade e tipo de contagem; mostrar dias, exclusões, fonte/cobertura e versão das regras | PRA-01, PRA-02 |
| RF07 | Confirmar prazo e evento de forma idempotente; atualização/cancelamento mantém ambos coerentes | PRA-03 |
| RF08.1 | Iniciar coleta manual com cliente, motivo, processo opcional e checklist obrigatório | DOC-01 |
| RF08.2 | Receber mensagem/arquivo pelo canal integrado, associar à coleta e registrar histórico, sem duplicação na reentrega | DOC-03 |
| RF08.3 | Exibir coleta em andamento, pronta para análise, intervenção e conclusão; recebido não implica aprovado | DOC-01, DOC-03 |
| RF08.4 | Visualizar/baixar arquivos privados, aprovar/reprovar, versionar substituição e solicitar reenvio rastreável | DOC-02, DOC-03 |
| RF08.5 | Alertar a equipe, atribuir responsável e passar de bot para humano com exclusão mútua; retomada explícita e auditada | DOC-04, DOC-05 |
| RF09 | Sugerir mensagens de aniversário e eventos do cliente por data/fuso, sem ocorrências duplicadas | REL-01 |
| RF10 | Modelos e personalização com rascunho revisado; envio individual, agendado e lote de restantes com estado real | REL-02, REL-03 |
| RF11 | Notificações internas por destinatário para prazos e pedidos de ajuda, com leitura persistida | DOC-04, BAS-02 |
| RF12 | Honorários por cliente/processo com tipo, valor decimal, vencimento e situação coerente | FIN-01 |
| RF13 | Total recebido por data de recebimento e saldo a receber por vencimento/período, calculados no servidor | FIN-03 |
| RF14 | Recebimento integral com data, método, autor e estorno; impedir duplicação concorrente | FIN-02 |
| RF15 | Cadastro, busca e detalhe de cliente/processo compartilhados entre agenda, documentos, mensagens e faturas | BAS-01 |
| RF16 | Preparar lembrete no evento e revisá-lo antes do envio; alteração/cancelamento invalida o agendado obsoleto | CAL-03, REL-03 |
| RF17 | Separar mensagem enfileirada, aceita, enviada, entregue, lida, falha e resultado incerto conforme evidência do canal | REL-03 |
| RF18 | Canal do escritório configurado com credencial privada e webhook verificado, sem resolução de tenant por dado livre do cliente | CANAL-01, CANAL-02 |
| RF19 | Manter cadastro verificado, recuperação de senha e convites de uso único, escopos OAuth, trial e RBAC existentes durante a migração | BASE-02, QA-01 |

RF08.1 e RF08.2 agora representam, respectivamente, entrada manual e integração real;
a redação antiga repetia a mesma operação em ambos. IDs existentes foram preservados
para facilitar rastreabilidade. IDs CAL/PRA/FIN/DOC/REL/BAS identificam fluxos; IDs
BASE/CLI/CANAL/ASYNC/ENVIO/OPS/QA identificam tarefas ou fases de implementação.

## Requisitos transversais

- Fonte operacional é a API/PostgreSQL; sem mocks ou localStorage para persistência de negócio de produção. Preferências de interface podem continuar locais.
- Escopos OAuth, RBAC, trial e RLS se somam. Novos objetos, arquivos, jobs e agregados são isolados por escritório; ADMIN não ignora o escopo do token.
- Respostas assíncronas não são comprovantes de entrega. Falhas preservam rascunho, permitem recuperação e não geram confirmação falsa.
- Concorrência, idempotência e versão são tratadas nos recebimentos, confirmações de prazo, lote de mensagens e passagem bot/humano.
- Toda interface tem estados de vazio, carregamento, erro e permissão, foco visível, teclado, responsividade e contraste. Estado não depende só da cor.
- Datas civis, instantes com timezone, dinheiro e paginação têm contratos explícitos. Resultados financeiros e jurídicos não são derivados de constantes da demonstração.
- Upload/download, retenção, auditoria, backup e restore têm critérios operacionais antes do uso com documentos reais.

## Dependências e exclusões do primeiro ciclo

Ainda não existe integração WhatsApp. Número/canal, provedor, permissões, regras de
conteúdo, limites e custo precisam ser definidos em CANAL-01. A funcionalidade
interna não pode pressupor sincronização com aplicativo WhatsApp externo.

Homologar regras/fontes do motor de prazos antes de usá-lo operacionalmente; o
código existente e a animação não são evidência de cobertura jurídica completa.

Ficam fora do primeiro ciclo: cobrança bancária automática, checkout/assinaturas,
Google Calendar, captura de tribunais, IA decisória, OCR como critério de aprovação
e contabilidade completa. A inclusão posterior exige requisito e plano próprios.

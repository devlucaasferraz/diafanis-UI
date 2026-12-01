# Gestão financeira

Interface Prisma integrada ao shell: dois totais, lista compacta e painel lateral
para criar/editar cobranças e registrar recebimentos ou pagamentos integrais.
Não processa Pix, cartão ou boleto; registra a forma informada pelo escritório.
Cadastro de clientes fica para a futura Gestão de clientes. Aqui são selecionados
clientes e processos existentes, sem digitação de UUID.

## Períodos e valores

- Início no mês civil atual de America/Recife; seletor mensal único e opção Todo o período para consulta.
- Recebimentos: CONTRATUAL, SUCUMBENCIAL e RECEITA. Despesas: DESPESA, em visão separada.
- Pago/recebido usa o mês de `data_pagamento`; aberto/cancelado usa o mês de vencimento.
- Cancelados aparecem na lista e no filtro, mas não somam nos totais.
- Pendentes com vencimento anterior ao dia civil aparecem como vencidos, sem gravar
  uma mudança automática de status na API.
- Os totais consideram todos os registros do período antes de busca, filtros e
  paginação visual. Listagens paginadas da API são percorridas integralmente.
- Valores são somados em centavos; datas exibidas em dd/mm/aaaa e enviadas em ISO.

## Contrato e confirmação

`GET/POST /api/faturas/` e `GET/PATCH/DELETE /api/faturas/{id}/` continuam sendo as
rotas operacionais. A API adiciona `forma_pagamento` nullable, `cliente_nome` e
`processo_numero`. A enum TypeScript é gerada por
`python manage.py export_payment_methods --format typescript`, a partir de
`faturas.enums.FormaPagamento`.

Novas faturas pagas e transições para PAGO exigem data e forma de pagamento.
Pagamentos históricos sem forma permanecem editáveis sem backfill fictício.
Reabrir limpa data e forma; não representa estorno bancário.

Formulários aguardam a API e preservam dados em erro. Mutações não repetem
requisições automaticamente após falha de rede. Uma resposta que não confirme
forma, situação ou data bloqueia repetição e oferece conferência. Em lote, cada
sucesso atualiza sua cobrança; falhas permanecem selecionadas. Exportação usa a
listagem filtrada, separador ponto-e-vírgula e escape de células.

## Publicação e verificação

Publicar a migration/API antes do frontend. Interfaces antigas não enviam forma
de pagamento e precisam ser recarregadas após a atualização. Não há processamento
financeiro externo, parcelas ou histórico completo de movimentações nesta entrega.

Testes cobrem períodos, segregação de despesas, centavos, cancelados, formulário,
falhas, resultados incertos, duplo clique, lote parcial e transporte HTTP. A API
valida migration com pagamento histórico e preserva OAuth, RBAC e RLS.

Prints em `docs/screenshots/financial-*.png` são revisão visual com dados fictícios
isolados; não comprovam gravação em produção.

## Balanço, PF/PJ e relatório PDF

A aba Visão geral reúne o balanço consolidado do período. Recebimentos e
Despesas têm resumos e tabelas próprios; o balanço não se repete nessas abas. Saldo realizado = receitas
quitadas - despesas quitadas. A receber e A pagar são apresentados separadamente.
Não há saldo bancário importado nem saldo inicial de caixa.

A tabela destaca descrição, categoria/processo, cliente, PF/PJ, CPF/CNPJ, datas e
situação em badge com texto e ícone. PJ usa CNPJ; PF mantém CPF. Não há inferência
pelo nome. Registros sem tipo/documento exibem informação indisponível. O cadastro
de novos clientes continua reservado à Gestão de clientes; os vínculos usam os
clientes existentes, incluindo empresas já cadastradas pela API.

Relatório PDF abre um painel com escolha Anual (`ano=AAAA`) ou Intervalo de
datas (`data_inicio=AAAA-MM-DD&data_fim=AAAA-MM-DD`). O período do documento é
independente do mês da tela e sempre tem início/fim, inclusivos. Inclui as duas
movimentações, independentemente dos filtros e da página visível da tabela. Usa totais calculados no servidor, fonte
Manrope incorporada, cabeçalho Diafanís, datas brasileiras e paginação. Cancelados
aparecem sem compor os totais. CPF/CNPJ completos permanecem na consulta/cadastro;
o PDF identifica cliente e PF/PJ. Erros não geram download. CSV continua seguindo
os filtros da tabela. Relatórios exigem as mesmas permissões do financeiro;
administrador da plataforma precisa informar um único escritório.

O PDF inclui a marca vetorial no cabeçalho, receitas em verde, despesas em
vermelho e valores alinhados à esquerda. Detalha quitação, vencimento, dias de
atraso/prazo restante e repete as contagens por situação em cada página da seção.
As cores do relatório não modificam a paleta dos componentes da plataforma.

Dados e cabeçalhos da tabela se alinham à esquerda, com células centralizadas
verticalmente. O período usa duas setas: anterior e seguinte, esta bloqueada no mês atual.
O nome do mês abre os 12 meses recentes, sem opções futuras, em menu de até 288px
com rolagem e seleção por teclado.


## Evolução visual

A Visão geral usa Recharts, carregado sob demanda, e Motion já instalado para
animações de entrada e atualização. Curvas mostram a variação acumulada no mês:
Quitado soma receitas quitadas menos despesas pagas por data de pagamento;
Com valores em aberto acrescenta entradas e saídas pendentes por vencimento.
Cancelados são excluídos; somas usam centavos inteiros. Todo o período agrega por
mês. Não há fixtures ou dados aleatórios na rota operacional: as séries são
calculadas da mesma lista de faturas carregada pela API. Pagos sem data de quitação
ficam fora da evolução e são informados no gráfico. Ausência de registros e falha
de carga não geram uma curva artificial.

Tooltips exibem os valores reais. Movimento reduzido desativa a entrada e as
animações das curvas/tooltips. Os botões de relatório e nova cobrança compartilham
altura, largura, espaçamento e tamanho de ícone.

# Desempenho e atualização do calendário

Diagnóstico realizado em 30/11/2026, sem alterar dados de produção.

## Evidências e limites

- Consulta ORM na EC2 para um intervalo de seis semanas: dois eventos, cerca de
  13 ms. O plano foi inspecionado com EXPLAIN; a amostra pequena não comprovou
  gargalo de banco nem justifica extrapolar para grandes volumes.
- Uma chamada HTTP de saúde levou 0,53 s via proxy Vite local e 0,50 s direto à
  API. Isso mede um caminho de rede de referência, não o endpoint autenticado
  completo de eventos, nem uma média de latência.
- No frontend, cada navegação limpava os eventos, desmontava a grade enquanto
  aguardava a API e repetia a busca mesmo ao voltar a um período já visitado.
  A criação também disparava nova leitura integral após o POST confirmado.
- Havia criação repetida de Intl.DateTimeFormat e o layout de cada dia era
  calculado duas vezes. Um microbenchmark Node/V8 com mil rótulos de horário
  mediu 129,89 ms criando um formatador por chamada e 2,87 ms reutilizando um.
  Esses valores não são uma medição de renderização da aplicação inteira.

## Mudanças

1. Grade visível imediatamente, com indicador de atualização e sem mostrar dados
   do período anterior como se fossem do novo. Erros reais são preservados.
2. Cache em memória de até oito intervalos por conta/escritório/perfil, TTL de
   30 segundos. Respostas maiores podem atender subintervalos contidos nelas.
   Nada é persistido no localStorage; desmontar a agenda descarta o cache.
3. Somente após sucesso do POST, a resposta validada da API é incorporada à grade.
   Períodos anteriormente armazenados são invalidados. Uma criação rejeitada não
   altera eventos nem simula sucesso.
4. Cancelamento/isolamento de respostas antigas, inclusive ao trocar de conta.
5. Formatação Intl reutilizada, agrupamento por dia e layouts memoizados.

## Validação

Os testes verificam número de leituras ao voltar a uma semana e ao abrir uma
semana de um mês em cache, descarte de respostas antigas, isolamento entre contas,
escritórios e perfis, TTL, limite de períodos, falhas de criação e atualização
confirmada sem GET adicional. A grade é testada com uma resposta ainda pendente.

Não foi realizada medição visual no navegador nesta sessão. A latência da primeira
busca continua dependendo da rede/API; não há promessa de atualização em tempo
real entre usuários. Eventos externos podem permanecer em cache até a expiração,
com nova leitura ao consultar o intervalo ou usar Retry após erro.


A transição visual usa Motion/framer-motion já instalado. A nova grade entra
imediatamente com rotação curta conforme a direção da navegação, sem retenção
da grade anterior por AnimatePresence/exit, sem aguardar HTTP e sem replay ao
receber os eventos. Não há animação de layout por célula. A preferência por
movimento reduzido desativa a transição.


### Faixa de dia todo

`AgendaAllDayRow` reutiliza a indexação por dia da semana e separa esses eventos
dos cálculos de posição e largura dos eventos temporizados. A faixa usa o mesmo
grid de sete colunas iguais do cabeçalho e dos horários. O limite de duas linhas
mantém a altura previsível; listas maiores têm rolagem própria. Nenhuma consulta
adicional à API ou medição de DOM é necessária.


### Conflitos sem compressão horizontal

`groupDayOverlaps` reutiliza os eventos ordenados de `layoutDay` para agrupar
colisões encadeadas em uma passagem. `AgendaOverlapGroup` mostra um resumo na
largura inteira do dia, sem criar faixas estreitas; a lista completa usa Popover
shadcn/Radix e mantém cada ID original. A quantidade de títulos visíveis depende
da altura do intervalo, com indicação explícita dos eventos restantes. Eventos
consecutivos sem sobreposição permanecem separados. A abertura do grupo não
faz novas consultas HTTP e não muda a autorização das ações dos eventos.

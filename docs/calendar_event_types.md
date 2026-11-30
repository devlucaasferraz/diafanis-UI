# Tipos de evento da agenda

## Pesquisa e escolha inicial

A [Projuris](https://www.projuris.com.br/blog/agenda-para-advogados-existe-um-modelo-ideal/)
descreve reuniões com clientes, audiências, diligências, sustentações orais,
protocolo e revisão de peças como atividades de agenda. A
[LexFlow](https://lexflowcrm.com.br/blog/agenda-juridica/) acrescenta perícias,
compromissos internos e ausências à organização da rotina.

A partir desses exemplos, adotamos o catálogo de produto abaixo. É uma seleção
inicial de categorias, sem inferir frequência estatística entre escritórios.
Subtipos, como audiência de instrução ou primeira consulta, ficam no título e na
descrição, para manter o seletor curto. Conciliação/mediação compartilham uma
categoria de agenda nesta etapa; o título identifica a atividade específica.

| Tipo no cadastro | Código persistido | Ícone |
| --- | --- | --- |
| Compromisso | COMPROMISSO | IoCalendarOutline |
| Atendimento | ATENDIMENTO | IoPersonOutline |
| Reunião | REUNIAO | IoPeopleOutline |
| Audiência | AUDIENCIA | Scale (Lucide) |
| Conciliação / mediação | CONCILIACAO_MEDIACAO | IoChatbubblesOutline |
| Diligência | DILIGENCIA | IoLocationOutline |
| Perícia | PERICIA | IoSearchOutline |
| Sessão de julgamento | SESSAO_JULGAMENTO | IoBusinessOutline |
| Sustentação oral | SUSTENTACAO_ORAL | IoMicOutline |
| Trabalho interno | TRABALHO_INTERNO | IoDocumentTextOutline |
| Ausência | AUSENCIA | IoRemoveCircleOutline |

Os ícones são Ionicons, exceto a balança jurídica Scale do Lucide. O símbolo
IoScaleOutline representa pesagem e não deve ser usado para audiências.

## Implementação e limites

- `event-types.ts` centraliza códigos e rótulos. `EventTypeIcon` mantém o mapa de
  ícones tipado e é reutilizado pelo seletor e pelos detalhes flutuantes.
- `EventTypePicker` usa os componentes shadcn/Radix de menu radio: seleção única,
  ícone por opção, teclado, indicação da escolha e retorno do foco ao gatilho.
- A lista tem rolagem interna, altura máxima de 320px limitada ao espaço disponível
  calculado pelo Radix e margem de colisão de 12px. O fundo da página não acompanha
  a rolagem da lista.
- O código selecionado é enviado em `tipo_evento`; a API existente aceita string
  de até 100 caracteres, sem enum fechado. Não é necessária migration.
- `PRAZO_PROCESSUAL` e o alias legado `PRAZO` continuam exibidos com IoTimerOutline,
  mas não são oferecidos no cadastro manual: seguem as regras do módulo Prazos.
- Códigos legados desconhecidos preservam o rótulo recebido e usam um ícone de
  interrogação. A classificação não altera dados antigos.
- Trabalho interno e ausência são categorias de eventos; não implementam um
  workflow de tarefas, aprovação de férias ou bloqueio automático de conflitos.

## Controles da agenda

O botão Hoje foi removido da toolbar; o destaque do dia atual permanece na grade.
Novo evento tem hover/foco branco com texto escuro. As setas avançam/retornam sete
dias na semana e um mês na visão mensal; testes de interação cobrem ambos os modos.


Ao alternar do mês atual para Semana, a agenda ancora a visão na data de hoje,
inclusive após navegar para outro mês e retornar. Para outros meses, a data
navegada é preservada. O marcador visual/`aria-current` só aparece se o dia atual
estiver na semana exibida; nunca é aplicado ao mesmo número de dia de outro mês.


## Apresentação de eventos de dia todo

Na semana, os eventos de dia todo aparecem em um painel que ocupa a altura da
coluna, com uma lista rolável se houver vários. A faixa horizontal com o rótulo
Dia inteiro foi removida. Se o mesmo dia também contiver eventos com horário,
a lista ocupa uma metade da coluna e os eventos temporizados a outra metade.
Todos continuam abrindo detalhes individualmente. A marcação de cadastro continua
sendo persistida no campo `dia_inteiro` da API.

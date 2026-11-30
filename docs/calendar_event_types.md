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

- A fonte do catálogo é `core.enums.TipoEvento` (Django TextChoices). A migration
  `0016_evento_tipo_enum` normaliza o alias `PRAZO` e adiciona uma constraint no banco.
  Tipos desconhecidos interrompem a migration para reclassificação explícita.
- `event-type.enum.ts` é gerado, não editado manualmente. A partir da API, executar:
  `.venv/bin/python manage.py export_event_types --format typescript > ../diafanis-UI/src/features/calendar/event-type.enum.ts`.
- `event-types.ts` deriva o catálogo manual e os rótulos. `EventTypeIcon` mantém o
  mapa de ícones tipado e é reutilizado pelo seletor, cards e detalhes.
- `EventTypePicker` usa menu radio shadcn/Radix com teclado e retorno do foco.
  A lista tem altura máxima de 320px limitada ao espaço disponível, com rolagem interna.
- `GET /api/eventos/tipos/` expõe o catálogo autenticado. A API valida os códigos
  e reserva `PRAZO_PROCESSUAL` para eventos gerados pelo módulo de prazos.
- O cliente aceita `PRAZO` como alias transitório; códigos desconhecidos são
  recusados pelo contrato, sem substituir dados inválidos por demonstrações.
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
a lista usa uma faixa de 144px, e as faixas simultâneas com horário preservam
a largura mínima de 112px cada. A coluna cresce conforme a concorrência e a grade
tem rolagem horizontal quando necessário. Títulos usam reticências, sem quebrar
palavras letra por letra; o responsável diferencia compromissos homônimos.
Todos continuam abrindo detalhes individualmente. A marcação de cadastro continua
sendo persistida no campo `dia_inteiro` da API.

# Calculadora de prazos

Entrega simplificada para a apresentação de 01/12/2026: comarcas reais de
Petrolina/TJPE e Juazeiro/TJBA, cálculo e salvamento via API, sem selo na tela.
A base anual de 2026 é carregada manualmente; não há sincronização automática
ou garantia de cobertura de atos extraordinários posteriores.

## Fluxo

A data inicial é exibida e digitada em `dd/mm/aaaa`, independentemente do idioma
do navegador. O seletor de calendário preenche o mesmo campo; a conversão para
`aaaa-mm-dd` acontece antes do envio à API, com validação de datas inexistentes.

1. `/api/comarcas/?ativo=true` fornece os UUIDs cadastrados; a UI restringe o
   primeiro recorte a Petrolina/TJPE e Juazeiro/TJBA.
2. `/api/prazos/simular/` calcula com os feriados/suspensões do banco.
3. `/api/prazos/` salva o prazo e seu evento vinculado de dia inteiro, com o
   responsável padrão da sessão. Não há agenda operacional em localStorage.
4. Sucesso só é exibido após IDs e vencimento retornarem da API. Erro de rede ou
   resposta incerta orienta conferir a agenda, sem repetição automática do POST.

`DeadlineCalculator` mantém o formulário e a invalidação; `DeadlineResultPanel`
mostra dias/vencimento; `DeadlineSaveAction` reutiliza `AgendaEventForm` do calendário e grava; `DeadlineMemory`
mostra a memória lateral. A faixa diária representa a memória resumida do servidor,
sem escolher outro vencimento. O formulário abre com título, vencimento de dia inteiro e tipo Prazo processual.
Título e descrição são editáveis; data e tipo preservam o cálculo. A descrição é
persistida atomicamente com o evento por `descricao_evento` e confirmada na resposta
`evento_descricao` da API. Isso requer atualizar também o backend, sem migration.
A faixa de dias tem rolagem horizontal e setas quando há dias além da largura.
Processo e outro responsável ainda não são campos
desta primeira fatia.

## Carregar a base no backend

O entrypoint da nova imagem executa `manage.py seed_regional_calendars` após as
migrations e antes de trocar para a role de runtime. Para um backend já iniciado,
executar o mesmo comando com credenciais de provisionamento. Ele pode ser repetido:
adiciona apenas registros ausentes e preserva registros manuais e prazos/eventos.

Fontes e datas ficam em `prazos/regional_calendar_2026_v1.py` no backend. O recorte
inclui calendários anuais/localidades de 2026 e o intervalo de suspensão civil
até 20/01/2027. Isso não constitui calendário completo de 2027.

## Roteiros rápidos

- Data inicial **30/11/2026**, **5 dias úteis**: Petrolina retorna **07/12/2026**;
  Juazeiro retorna **09/12/2026**, pela base cadastrada.
- Data inicial **18/09/2026**, **1 dia útil**: Petrolina retorna **22/09/2026**;
  Juazeiro retorna **21/09/2026**, pela ocorrência local de Petrolina.
- Adicionar ao calendário → preencher título → salvar → abrir calendário.

Os resultados pressupõem essa base e podem mudar se houver outras ocorrências
cadastradas no ambiente. Testes de transporte/UI usam fixtures; os testes regionais
do backend verificam cálculo, persistência e consulta da agenda em PostgreSQL
isolado. Sincronização e controles futuros: [calendários judiciais](../../../docs/judicial_calendar_sync.md).

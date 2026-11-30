# Calendários judiciais por comarca

Análise em 30/11/2026. Escopo confirmado pelo produto: começar por TJPE e TJBA,
com Petrolina e Juazeiro como piloto. A sincronização descrita abaixo é uma
**proposta**; não há coletor, calendário oficial homologado ou importação automática
instalados por esta alteração.

## Entrega simplificada para 01/12/2026

O produto autorizou priorizar a apresentação: a versão atual calcula e salva pela
API, com base anual/local de 2026 cadastrada manualmente para Petrolina/TJPE e
Juazeiro/TJBA. Não há selo de demonstração na tela. O bloqueio provisório do
frontend foi removido. `seed_regional_calendars` instala essa base no início da
imagem; não consulta a internet e não recalcula prazos/eventos existentes.

Fontes/datas e limites: `prazos/regional_calendar_2026_v1.py` no backend. O comando
adiciona os intervalos de suspensão civil até 20/01/2027, sem prometer calendário
completo de 2027 ou atualização de atos extraordinários. Coleta automática,
versionamento e os critérios de segurança descritos abaixo são evolução futura.


## Requisito crítico de liberação — 30/11/2026

O produto atende escritórios de advocacia. Erro de calendário ou contagem pode
causar perda de prazo e dano ao cliente. Atualização e correção são condições de
liberação operacional, não uma melhoria posterior à publicação da calculadora.

Não é possível prometer ciência instantânea de todo ato publicado, nem risco
zero. Precisamos demonstrar o que foi consultado, quando, com qual cobertura e
qual tratamento das lacunas. Uma consulta HTTP bem-sucedida, um timestamp recente
ou a presença de alguns feriados não certificam um calendário completo.

Condições cumulativas antes de habilitar a confirmação operacional:

- Fontes oficiais aprovadas por tribunal/comarca/unidade e revisão das regras;
  cobertura de todo o intervalo calculado, incluindo extensão e mudança de ano.
- Coleta recorrente e detecção de novos atos/retificações, com política de
  atualização por fonte homologada e prazo máximo de defasagem justificado.
  Não inventar esse prazo ou apresentá-lo como garantia de atualização imediata.
- Monitoramento de última consulta, publicação e revisão como instantes distintos;
  detectar falha, mudança de formato, fonte omitida, fila atrasada e importação
  parcial. Alertas precisam de destinatário/responsável, escalonamento e procedimento
  de contingência; apenas registrar logs não fecha o controle.
- Validação no backend, no momento de simular para uso operacional e de confirmar:
  falta de evidência, defasagem ou cobertura incompleta impedem a operação. Não
  substituir fonte indisponível por lista vazia e não aceitar campos de verificação
  enviados pelo navegador como prova de homologação.
- Simulação e confirmação ligadas à mesma versão imutável de calendário/motor,
  com conflito/revisão se houver mudança e chave de idempotência por escritório.
- Retificações produzem análise de impacto e revisão dos responsáveis. Preservar
  cálculo anterior e evidências. Audiências/compromissos confirmados não devem ser
  deslocados por uma atualização de feriados ou pelo recálculo de outro domínio.
- Homologação com cenários revisados, testes de isolamento e de falhas das fontes,
  contingência operacional e auditoria de quem conferiu/confirmou cada resultado.

O bloqueio provisório da UI foi substituído pela entrega simplificada autorizada
pelo produto, descrita acima. O endpoint de simulação e o salvamento estão ativos
no código, com base manual. **Isso ainda
não implementa os controles no backend, não cria sincronização e não torna a
calculadora apta à produção.** O backend e quaisquer outros clientes precisam do
mesmo requisito de liberação. Não há mudança de produção/deploy nesta tarefa.

## Viabilidade e fontes

É possível manter calendários por jurisdição. A integração precisa combinar atos
do tribunal, feriados locais reconhecidos, suspensões supervenientes e regras de
contagem. Não foi identificada nesta pesquisa uma API pública única, documentada
pelos dois tribunais, que entregue esse conjunto completo. Isso não prova a
inexistência de serviços institucionais: convênios e acesso a dados estruturados
podem ser investigados com os tribunais. O desenho inicial deve funcionar com
HTML/PDF oficiais e revisão antes de publicação.

Fontes oficiais consultadas:

- [TJPE: calendário forense de 2026 e Ato Conjunto 43/2025](https://portal.tjpe.jus.br/web/portal/-/tjpe-divulga-calend%C3%A1rio-de-feriados-forenses-de-2026).
  Há transferências de datas e disposições próprias do Judiciário. Logo, uma
  biblioteca genérica de feriados nacionais/estaduais não reproduz o calendário.
- [TJPE: feriados nas comarcas de Pernambuco](https://portal.tjpe.jus.br/servicos/consulta/feriados/feriados-oficiais-nas-comarca-de-pernambuco).
  A página identifica Petrolina e suas datas locais. A lista, sozinha, não
  demonstra cobertura de atos extraordinários ou de todos os anos.
- [TJBA: expediente forense de 2026](https://www.tjba.jus.br/portal/decreto-judiciario-estabelece-o-expediente-forense-e-administrativo-do-tjba-para-2026/)
  e [repositório de feriados locais](https://www.tjba.jus.br/portal/feriados-municipais/).
- [TJBA: Decreto 09/2026, texto compilado](https://www7.tjba.jus.br/secao/arquivo/9/41226/DJ%2009.2026%20-%20Texto%20compilado.pdf).
  O ato reconhece datas locais e regula a comunicação/reconhecimento de outras
  ocorrências. Não importar automaticamente todo ponto facultativo municipal
  como suspensão judicial. O texto contém alterações: coletar o original uma
  única vez não mantém o calendário atualizado.
- [TJBA: calendário de suspensão de prazos](https://www.tjba.jus.br/portal/calendario-de-suspensao-de-prazos/).
  O próprio portal informa que a consulta é informativa e não substitui os atos.
- [CNJ: API Pública do DataJud](https://www.cnj.jus.br/api-publica/).
  O escopo documentado é metadados processuais; isso não estabelece um contrato
  de calendário judicial. Não usá-la como fonte presumida de feriados.
- [CPC, texto atualizado: arts. 219, 220 e 224](https://www2.camara.leg.br/legin/fed/lei/2015/lei-13105-16-marco-2015-780273-normaatualizada-pl.html).
  Separar dias úteis, suspensão do curso do prazo, expediente e definição do
  marco inicial conforme a modalidade de comunicação. Esta proposta técnica
  requer homologação das regras aplicáveis antes de declarar cobertura jurídica.

## O que existe e o que impede uma sincronização confiável

O backend já possui `Comarca(nome, uf, tribunal)`, `FeriadoSuspensao`, simulação,
persistência do prazo e projeção transacional em `Evento`. É uma base reaproveitável.

Limites observados em `prazos/models.py`, `services.py` e `views.py`:

1. Abrangências são NACIONAL, ESTADUAL e COMARCA. O filtro estadual usa só UF;
   não existe escopo de tribunal, grau, unidade ou sistema eletrônico. Uma
   suspensão do TJPE não deve passar a valer para TRT6 ou Justiça Federal.
2. Ocorrências não possuem ato, URL, arquivo de evidência, revisão, versão,
   data de consulta nem intervalo de cobertura. Cadastro vazio não prova dia útil.
3. `FERIADO`, `RECESSO` e `SUSPENSAO` viram bloqueios integrais por dia. Falta
   distinguir ausência de expediente, suspensão da contagem e prorrogação de
   começo/vencimento. Horários parciais e indisponibilidade de sistema não cabem
   nesse modelo sem perder significado.
4. Motivos sobrepostos são reduzidos a um texto por data. A memória perde as
   referências das outras ocorrências.
5. Criar/editar feriado chama recálculo dos prazos abertos. Edição considera o
   escopo/intervalo novos; exclusão não possui tratamento equivalente. Importar
   diretamente por esse CRUD pode mover vencimentos, omitir impactos do escopo
   anterior e não oferece histórico de decisão.
6. Existem expectativas inconsistentes nos testes antigos: 17/07/2026 está
   comentado como quinta, mas é sexta; há expectativa de início em sábado e um
   feriado anterior ao marco inicial esperando antecipar o vencimento. Reproduzir
   a suíte em PostgreSQL descartável e homologar cenários antes de corrigir
   serviço ou testes. Não alterar datas apenas para obter testes verdes.
7. Confirmar prazo não tem chave de idempotência. Desabilitar botão não resolve
   repetição em outra aba, reload ou timeout com commit efetuado.

A UI desta entrega chama os contratos existentes e identifica o resultado como
simulação sem cobertura oficial verificada. Não certifica nem corrige esses
limites do motor por uma alteração visual.

## Identidade e calendário aplicável

A escolha deve resolver `ramo → tribunal → grau/unidade → comarca → período`.
No piloto, o ramo será Justiça Estadual. A UF ajuda na busca, mas não escolhe o
calendário. A agenda do escritório continua sendo outra entidade: ela recebe o
evento do prazo, não uma cópia do calendário judicial inteiro.

- Preservar o UUID atual da comarca. Relacionar identificadores externos por
  fonte e aliases revisados, sem usar somente o nome da cidade como chave.
- Município (por exemplo, código IBGE) e comarca são conceitos distintos; uma
  comarca pode abranger mais de um município. Mapear também unidade/grau quando
  o ato exigir. O número CNJ ajuda a identificar tribunal/origem, mas não basta
  para inferir toda regra, rito ou unidade competente.
- Resolver em conjunto ocorrências nacionais aplicáveis ao regime, do tribunal,
  da comarca e da unidade/sistema. Sobreposições acumulam evidências, não dias
  extras. Revogação/transferência tem relação explícita com o ato substituído.
- Regras de intimação/publicação/ciência são entradas próprias. A calculadora
  inicial recebe uma data de intimação já conferida; não presumir que a data de
  disponibilização no diário é equivalente.

## Modelo proposto

| Recurso novo | Conteúdo e responsabilidade |
| --- | --- |
| Fonte oficial | Tribunal, tipo de documento, URL permitida, identificador externo e estratégia de consulta |
| Documento/ato capturado | Arquivo ou HTML bruto, hash, publicação, coleta, referência normativa e encadeamento de retificações |
| Ocorrência judicial | Início/fim e fuso, escopo, efeito na contagem/expediente/vencimento, ato, vigência e revogação |
| Versão de calendário | Conjunto imutável de ocorrências aprovadas, escopo, período coberto, instante da revisão, autor e versão anterior |
| Cobertura | Tribunal/comarca/unidade, intervalo, fontes consultadas, lacunas e estado: sem cobertura, parcial, revisado ou desatualizado |
| Snapshot do cálculo | Entradas, versão do motor e calendários usados, trilha diária com todas as evidências e resultado |
| Revisão de prazo | Resultado anterior/proposto, motivo da mudança, decisão do responsável e trilha de auditoria |

Catálogos normativos oficiais são compartilhados, com leitura autenticada e
escrita administrativa explícita, seguindo o padrão de catálogo existente.
Prazos, revisões e eventuais ajustes privados recebem escritório e políticas RLS;
nenhum ajuste de um escritório altera o catálogo global. Migrations devem definir
políticas/grants também para os novos catálogos. Runtime e jobs não usam bypass
RLS. Documentos normativos não recebem credenciais ou dados processuais privados.

Uma cobertura revisada informa **o que foi conferido e quando**, não garante que
nenhum ato superveniente será publicado. Se a contagem atravessar dezembro/janeiro
ou se estender por suspensão/prorrogação, verificar cobertura do intervalo inteiro,
inclusive do novo ano. Se uma fonte obrigatória estiver indisponível ou a
cobertura estiver defasada, preservar a última versão para histórico e consulta,
com seu estado explícito, mas bloquear confirmação operacional. Um aviso de
defasagem não autoriza confirmar prazos. Jamais transformar falha de coleta em
calendário vazio.

## Pipeline de atualização

```mermaid
flowchart LR
  A[Fontes oficiais] --> B[Captura com evidência e hash]
  B --> C[Extração por tribunal]
  C --> D[Validação e comparação]
  D --> E[Revisão das diferenças]
  E --> F[Publicação de versão imutável]
  F --> G[Simulações novas]
  F --> H[Análise dos prazos afetados]
  H --> I[Revisão do responsável]
  I --> J[Atualização transacional do prazo e evento]
```

1. Começar por cadastro/importação revisada dos atos anuais e locais de Petrolina
   e Juazeiro. Consultas recorrentes detectam mudanças e novos atos; frequência
   e janela de acompanhamento devem ser definidas para a operação, não presumidas
   como garantia de atualização imediata.
2. Adaptadores específicos para TJPE/TJBA. Preferir feed/API oficial se houver
   contrato comprovado; HTML/PDF são fontes alternativas. OCR ou extração por IA
   apenas propõem candidatos em revisão, sem decidir efeitos jurídicos.
3. Registrar falhas por fonte, último sucesso, mudanças de formato e conflitos.
   URLs e redirects limitados aos hosts oficiais aprovados; timeout, limites de
   tamanho/tipo e resposta. Não executar scripts de documentos capturados nem
   permitir busca de URL arbitrária fornecida pelo navegador.
4. Identidade de ato + revisão/hash evita reimportação. Diferenciar remoção do
   portal, indisponibilidade e revogação normativa; desaparecimento não apaga uma
   ocorrência aprovada. Guardar tanto vigência jurídica como momento em que o
   sistema tomou conhecimento da informação.
5. Publicar cada versão atomicamente após revisão. O cálculo usa uma versão
   estável, sem consulta ao portal no meio da requisição. Isso evita misturar
   dados novos/antigos. A operação ainda depende da saúde e atualização das fontes
   obrigatórias, verificadas no backend; indisponibilidade impede confirmação no
   escopo afetado.
6. Detectar impacto comparando versões, inclusive prazo que encurta, remoção de
   feriado e alteração de escopo. Começar recalculando candidatos abertos do
   escopo com o motor completo; otimizar o filtro só com prova de equivalência.
   Preservar prazo anterior e mostrar diferença ao responsável. Não mover evento
   já confirmado silenciosamente. Prazos cumpridos/cancelados preservam snapshot.

## Contratos propostos e entrega em fatias

As URLs e campos a seguir ainda não existem; devem ser versionados no contrato
antes de implementação.

1. **Base e homologação:** resolver divergências do motor com casos revisados;
   separar efeitos por regime, catálogo e cobertura. Testes de fim de semana,
   recesso, feriado local, sobreposição, virada de ano e início/publicação. Não
   anunciar CPC/CLT universal em um seletor simples de dias úteis/corridos.
2. **Piloto manual auditável:** documentos fonte e versões aprovadas para TJPE,
   TJBA, Petrolina e Juazeiro. Uma consulta de cobertura retorna os períodos,
   fontes, revisão e lacunas, sem apresentar cadastro de comarca como integração.
3. **Simulação versionada:** evoluir `/api/prazos/simular/` de forma aditiva com
   `calendarios`, `versao_motor`, `cobertura`, `dias` e identificador/hash da
   simulação. Cada dia traz contado/excluído/prorrogado e referências normativas.
   A UI deixa de reconstruir a apresentação diária a partir da memória resumida.
4. **Confirmação idempotente:** confirmar o identificador de simulação com chave
   única por escritório. Se calendário/motor mudou, retornar conflito com novo
   resultado, sem criar evento; revisão explícita antes de confirmar. Repetição
   válida retorna o mesmo prazo/evento. Snapshot e evento na mesma transação.
5. **Coleta assistida:** adaptadores coletam e apresentam diferenças para revisão;
   falha de fonte mantém versão anterior e sinaliza defasagem. Testes de alteração
   de HTML/PDF, duplicação, correção, revogação e fonte indisponível.
6. **Impactos e acompanhamento:** revisão de vencimentos existentes, notificação
   por destinatário e atualização auditada. Homologar com dois escritórios,
   escopos read/write, perfis e isolamento de snapshots/arquivos privados.

## O que esta branch implementa

- Composição Prisma semelhante à cena de Prazos da landing; sem datas ou
  suspensões fictícias na rota operacional.
- Comarcas ativas reais do TJPE/TJBA, com paginação, erros e estado vazio.
- Simulação HTTP e vencimento do servidor; alteração de entrada invalida resultado
  e respostas antigas não o restauram. Até evoluir o contrato, a faixa diária é
  uma representação da regra atual do servidor e da memória resumida, não um novo
  cálculo de vencimento nem memória normativa completa.
- Salvamento por `/api/prazos/` reativado para a entrega simplificada. O contrato
  cria o evento vinculado no backend, com usuário
  atual como responsável padrão. Não cria evento avulso ou grava em localStorage.
- Formulário de confirmação com título e resultado persistido; sem associação a
  processo ou escolha de outro responsável nesta primeira fatia. Datas são de dia
  inteiro no fuso atualmente configurado pelo backend.
- Sem repetição automática do POST por erro de rede. Respostas ambíguas direcionam
  à conferência da agenda; idempotência entre abas/reloads continua pendente no
  servidor. Nenhuma confirmação de sucesso sem ID do prazo, evento e vencimento.

Não implementa os recursos novos propostos, não importa feriados da internet e
não declara cobertura jurídica homologada. Testes do frontend usam fixtures; não
substituem integração autenticada contra PostgreSQL e conferência das fontes.

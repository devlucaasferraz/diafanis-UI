# Central de Documentos — integração com a API

A integração originalmente desenvolvida em `feature/triage-api` utiliza as rotas
existentes de clientes, processos, triagens e documentos. As consultas e mutações
passam por `src/shared/api-client.ts`, com cookies HttpOnly, `credentials: include`
e o cabeçalho anti-CSRF `X-Requested-With`. O cliente HTTP paralelo foi removido.

`ApiError` mantém status, código e erros de campos. HTTP 401 avisa o gerenciador de
sessão; `trial_expired` segue o fluxo de planos; `insufficient_scope` permanece uma
recusa de autorização. Não há retry anônimo, token no localStorage ou fallback para
mocks quando a consulta falha. Falhas ao consultar clientes ou processos aparecem
como erro, em vez de listas vazias aparentemente bem-sucedidas.

Uploads usam `FormData` sem fixar `Content-Type`, preservando o boundary do navegador.
A prévia e o download usam `GET /api/documentos/{id}/download/` pelo mesmo cliente
autenticado. A URL devolvida nos metadados não é aberta diretamente nem substituída
por `/media/`. PDF, JPEG, PNG e WebP são exibidos por blob; HTML e respostas de erro
não viram prévia. O carregamento é cancelado e a URL temporária é liberada ao fechar
ou trocar o arquivo. A autorização de cada arquivo continua no backend/RLS.

Sem canal WhatsApp integrado, criação de coleta e reprovação registram ações manuais,
com os controles de envio automático desabilitados. Abrir um link do WhatsApp é uma
ação manual externa, não confirmação de envio ou integração com o bot. Anexar um
arquivo também não significa aprová-lo.

## Build e preview

A branch incorpora a base `develop`, incluindo `previews: {}` no `wrangler.jsonc`.
A publicação de branches usa `wrangler preview`; produção usa `wrangler deploy`.
Testes e build não requerem credenciais reais. Para uso autenticado em um domínio
de preview, o frontend/API precisam de configuração compatível de origem, CORS e
cookies: um preview `workers.dev` não herda automaticamente a sessão de produção em
`diafanis.app.br`. Não relaxar cookies ou CORS globalmente para contornar isso.

## Validação

- `api.test.ts`: opções de autenticação, ações, multipart, 401, escopos, trial e
  resposta binária/erro do endpoint privado, com transporte HTTP substituído no teste.
- `DocumentPreview.test.tsx`: uso de blob em vez da URL externa, falha de acesso,
  cancelamento e liberação da URL temporária.
- `triage.test.tsx`: fluxos de UI com serviços substituídos, incluindo erros de
  consulta e ausência de disparo automático sem integração.

Esses testes não comprovam integração ao vivo com provedor WhatsApp ou configuração
CORS de um domínio de preview específico. O canal externo continua pendente no
[plano da plataforma](../../../docs/implementation_plan.md).


## Separação da esteira e do acervo

`TriageContainer` usa apenas coletas abertas e seus documentos. A conclusão retira
um atendimento da fila, sem alterar os arquivos salvos. Em Clientes,
`ClientDocumentsArchive` consulta os documentos pelo cliente, sem depender de
triagem ativa ou aprovação, e permite prévia/download privados e anexo manual.
A área arrastável é compartilhada; o acervo não apresenta ações de revisão ou bot.
Anexos novos usam PENDENTE, tanto no acervo quanto na coleta. Nenhuma resposta de
envio WhatsApp é simulada. Retomar bot permanece desabilitado até existir canal.

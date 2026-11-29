# Contribuição e commits

## Convenção de commits

O histórico do projeto usa emojis descritivos e mensagens em português. Manter esse
padrão em novos commits, com o formato:

```text
:emoji: tipo(escopo opcional): descrição concreta em português
```

| Emoji | Tipo | Uso |
| --- | --- | --- |
| `:sparkles:` | `feat` | Nova funcionalidade |
| `:bug:` | `fix` | Correção de comportamento |
| `:lock:` | `fix` | Correção de segurança |
| `:recycle:` | `refactor` | Refatoração preservando comportamento |
| `:art:` | `style` | Alteração visual sem nova regra funcional |
| `:memo:` | `docs` | Documentação |
| `:white_check_mark:` | `test` | Testes |
| `:wrench:` | `chore` | Configuração e manutenção |
| `:rocket:` | `chore(deploy)` | Alteração específica de publicação |

Usar shortcodes, como os commits predominantes do projeto; não remover o prefixo
do emoji para adotar apenas Conventional Commits. Exemplos:

```text
:memo: docs(arquitetura): define o plano da plataforma a partir da landing
:art: style(shell): aplica a identidade neutra à navegação interna
:sparkles: feat(calendario): persiste os eventos e adiciona visão semanal
:lock: fix(oauth): exige escopo de escrita nas operações protegidas
```

Um commit trata uma mudança coerente e explica o resultado; evitar “pequenos ajustes”
sem identificar o que mudou. Correção funcional não vira `style` só porque altera
uma tela. Não reescrever commits publicados apenas para padronizar mensagens.
Não incluir segredos, builds, backups ou mudanças de outros trabalhos no commit.

## Planejamento, PR e validação

Consultar o [estado atual](docs/architecture.md), o [system design](docs/system_design.md),
o [design system](docs/design_system.md) e o [plano](docs/implementation_plan.md).
Documentação alvo não comprova implementação. PRs identificam a entrega do plano,
o comportamento final, contratos/migrations e evidências de validação pertinentes.

Mudanças visuais têm prints desktop/mobile; integrações têm cenário de falha e
permissões. Um módulo só é concluído com persistência, autorização e estados reais.
Não substituir erro de API por dados simulados nem declarar enviado sem evidência.

Respeitar as branches e a revisão do repositório. Não assumir que push publica a
aplicação: conferir a integração Workers Builds e a branch de produção conforme o
README; deploy manual também está disponível. Alterações de produção precisam de
versão identificada, verificações e forma de retorno.

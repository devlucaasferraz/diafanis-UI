# Orientações do repositório

- Ler `CONTRIBUTING.md` antes de preparar commits ou PRs. Novos commits usam emoji descritivo, tipo e descrição em português, por exemplo `:sparkles: feat(calendario): persiste eventos`. Não reescrever o histórico publicado para padronizar mensagens.
- `docs/architecture.md` descreve o estado atual; `docs/system_design.md` e `docs/implementation_plan.md` descrevem o alvo e a sequência de entregas. Não apresentar propostas como implementadas.
- Landing, Sobre nós e autenticação aprovada definem a identidade; consultar `docs/design_system.md`. Evitar visual azul/GlassPanel legado em novas telas. Títulos/textos à esquerda, campos preservando a disposição funcional e texto conciso.
- Fluxos operacionais usam API real; mocks ficam em testes/fixtures/demonstrações. Não simular sucesso em falha de persistência ou envio.
- Preservar mudanças existentes no working tree e fazer alterações limitadas à tarefa. Nunca incluir secrets, backups ou builds em commits.

- Ícones: Ionicons é a biblioteca principal; usar Lucide como complementar quando faltar o símbolo adequado. Manter tamanho/traço compatíveis e imports nomeados. Não compor traços em CSS nem girar símbolos de outro significado; consultar `docs/design_system.md`.

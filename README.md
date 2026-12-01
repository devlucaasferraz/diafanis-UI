# Diafanís UI

Interface web da plataforma **Diafanís — Sistema de Gestão para Escritórios de Advocacia**.

## Documentação e identidade visual

A **landing page (`/`) e a página Sobre nós (`/sobre-nos`) são a referência da nova UI do Diafanís**. As features internas ainda usam o visual anterior e têm migração visual pendente. Novas interfaces devem seguir essa direção, adaptada ao uso operacional.

- [Design system e migração visual](docs/design_system.md)
- [Arquitetura e estado atual dos módulos](docs/architecture.md)
- [System design alvo](docs/system_design.md)
- [Plano de implementação das funcionalidades da landing](docs/implementation_plan.md)
- [Contribuição e padrão de commits com emojis](CONTRIBUTING.md)
- [Requisitos funcionais](docs/Documento%20de%20Requisitos%20do%20Sistema%20Diafanís.md)

As imagens em `references/` são referências históricas da PoC. A migração visual não implica que fluxos simulados já estejam integrados à API.

---

## 🚀 Como Executar e Buildar

### Pré-requisitos
- **Node.js** (versão LTS recomendada)
- **Gerenciador de pacotes Yarn**

### Passo a passo

1. **Instalar as dependências:**
   ```bash
   yarn install
   ```

2. **Executar em modo de desenvolvimento:**
   ```bash
   yarn dev
   ```
   A aplicação estará disponível em `http://localhost:5173`.

3. **Gerar a build de produção:**
   ```bash
   yarn build
   ```
   Os arquivos compilados serão gerados no diretório `dist/`.

4. **Rodar os testes:**
   ```bash
   yarn test
   ```

---

## Publicação na Cloudflare

O Worker usa `wrangler.jsonc` e serve os assets gerados em `dist/`, com fallback de
SPA. O bloco `previews: {}` habilita o comando de preview do Workers Builds; assets
e compatibilidade permanecem no nível principal, conforme a configuração do Wrangler.

Em **Workers & Pages → diafanis-ui → Settings → Build**, conferir:

| Configuração | Valor |
| --- | --- |
| Branch de produção | `main` |
| Build command | `yarn run build` |
| Deploy command (produção) | `npx wrangler deploy` |
| Preview command (demais branches) | `npx wrangler preview` |

O comando de preview cria/atualiza uma prévia da branch, sem promover para produção.
Se o log da própria `main` executar `wrangler preview`, corrigir o comando de produção
no painel. Se o erro for de outra branch, preservar o comando e incluir a configuração
`previews` dessa branch. Retentar uma build usa as configurações atuais do painel,
mas precisa de um commit que já contenha a correção em `wrangler.jsonc`.

Deploy manual continua possível após `yarn build`, usando `npx wrangler deploy`.
`yarn preview` é apenas o servidor local do Vite, não um deploy na Cloudflare.

No desenvolvimento com `yarn dev`, `/api` usa o proxy do Vite. Apenas requisições
cujo `Origin` corresponde ao próprio host e porta de loopback (`localhost` ou
`127.0.0.1`) têm a origem encaminhada como a origem da API de destino. Isso permite
usar a sessão via cookie em `http://localhost:5173` sem ampliar a lista de origens
aceitas pelo backend. Origens externas permanecem inalteradas e sujeitas à
validação do backend. `VITE_API_PROXY_TARGET` permite trocar a API do proxy.

A prévia do frontend não cria backend ou banco de homologação: o endereço da API
é incorporado por `VITE_API_URL` na build. Configurar API/CORS/cookies apropriados
antes de testar operações reais em um domínio de preview. Nunca inserir credenciais
do backend em variáveis `VITE_*`, pois elas ficam públicas no JavaScript.

Referências: [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
e [configuração de Previews](https://developers.cloudflare.com/workers/previews/configuration/).

---

## 🌿 Fluxo de Branches

Adotamos o seguinte padrão para organização do repositório:

- `main` *(produção)*: Branch principal estável. No Workers Builds, configurar esta como branch de produção, com `npx wrangler deploy`; outras branches usam previews isolados. **Recebe PRs exclusivamente da `develop`**.
- `develop` *(desenvolvimento)*: Branch de integração. Aceita PRs vindos das branches de feature.
- `feature/<nome-da-feature>`: Branches de trabalho criadas para cada funcionalidade ou tela. PRs abertos para `develop` com merge condicionado à aprovação em Code Review.

---

## 🔍 Regras de PR e Code Review
Trabalhamos em pares para revisão cruzada de código. 

### Para quem abre o PR (Bom senso e atomicidade):
- **PRs atômicos:** Foque em uma única tela, funcionalidade ou correção.
- **Commits claros:** Emoji descritivo + tipo + resultado em português, conforme [CONTRIBUTING.md](CONTRIBUTING.md).
- **Evite PRs gigantescos:** Não acumule milhares de linhas alteradas em poucos commits.

### Diretrizes para a Revisão (Code Review criterioso):
- [ ] **Comentários:** Verificar e remover comentários desnecessários ou redundantes.
- [ ] **Alinhamento e layout:** Componentes desalinhados ou cortados, layout quebrado, etc.
- [ ] **Eficiência:** Identificar trechos que podem ser escritos de forma mais performática ou limpa.
- [ ] **Arquitetura:** Garantir que pastas, hooks e componentes estejam em seus locais corretos no projeto.
- [ ] **Design/UI:** Evitar visual poluído e excesso desnecessário de cards/badges (evitar o estilo *"vibe coding"*).
- [ ] **Modularização:** Evitar *God Components* (componentes gigantescos e acumuladores de responsabilidade).
- [ ] **Testes:** Garantir a presença de testes automatizados de componentes para o que foi implementado.

---

## 👥 Integrantes

- Lucas Ferraz
- Gabriel Cavalcanti
- Maria Bianca
- Pedro Ventura

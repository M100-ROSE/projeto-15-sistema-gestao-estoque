# StockFlow — Frontend (Sistema de Gestão de Estoque)

Interface web para controle de produtos, movimentações de entrada/saída, alertas de estoque mínimo e categorias. Construída em **React 19 + TypeScript + Vite**, sem bibliotecas de UI ou de estado externas — CSS próprio com design system em variáveis e camada de dados isolada em `src/lib`.

## Como rodar

### 1. Backend (ASP.NET Core, porta `5000`)

```bash
cd ../backend
dotnet run                      # http://localhost:5000
```

O backend libera CORS para o front em desenvolvimento e já sobe com produtos seed (incluindo itens abaixo do mínimo). Detalhes em `../backend/README.md`.

### 2. Frontend (porta `5173`)

Requisitos: Node.js 20+ (recomendado 22) e npm.

```bash
npm install
npm run dev                     # http://localhost:5173
```

Para apontar para outra API, copie `.env.example` para `.env.local` e ajuste:

```bash
VITE_API_URL=http://localhost:5000
```

> A variável é lida em tempo de build (`import.meta.env.VITE_API_URL`). Sem barra no final. Se não for definida, o padrão é `http://localhost:5000`.

### Scripts

| Script | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento Vite com HMR em `http://localhost:5173` (escuta em `0.0.0.0`) |
| `npm run build` | Checagem de tipos (`tsc -b`) e build de produção em `dist/` |
| `npm run preview` | Serve o build de produção em `http://localhost:4173` |
| `npm run lint` | Oxlint (regras de React hooks e exportações de componentes) |

### Docker

```bash
docker build -t estoque-frontend --build-arg VITE_API_URL=http://localhost:5000 .
docker run --rm -p 4173:4173 estoque-frontend
```

Multi-stage com `node:22-alpine`: compila com `npm run build` e serve o `dist/` via `vite preview` na porta `4173`.

## O que a interface oferece

A navegação usa hash routing (`#/produtos`, `#/movimentacoes`, `#/alertas`) e se adapta a desktop (sidebar fixa) e mobile (cabeçalho com abas roláveis).

- **Produtos** — indicadores (produtos cadastrados, valor em estoque, unidades, alertas), busca por nome/SKU/descrição, filtros por categoria e status (`Em estoque`, `Estoque baixo`, `Sem estoque`), tabela com barra de nível de estoque, ações de movimentar, editar e excluir. Cadastro/edição em modal com validação no cliente (nome, SKU, categoria, preço com vírgula, estoque mínimo, quantidade inicial na criação).
- **Movimentações** — resumo de entradas/saídas, busca, filtros por tipo e período (hoje, 7, 30 dias), histórico em tabela com saldo após a operação. Registro em modal com seletor entrada/saída, produtos, quantidade limitada ao saldo na saída, motivos pré-definidos (com opção "Outro") e prévia do estoque projetado.
- **Alertas** — produtos com quantidade igual ou abaixo do estoque mínimo, ordenados por criticidade, com sugestão de reposição e ação direta de registrar entrada.
- **Estados** — skeletons de carregamento, telas de erro com "Tentar novamente", estados vazios e avisos com `role="alert"` / `aria-live`.
- **Acessibilidade** — skip link, `main`/`nav`/`aside` semânticos, `aria-current` na navegação, labels (visíveis ou `sr-only`), `aria-invalid`/`aria-describedby` nos campos, foco no primeiro erro ao enviar, fechamento de modais com `Esc` e clique no overlay, animações reduzidas via `prefers-reduced-motion`.

## Integração com a API

Contrato assumido (compatível com o backend .NET do projeto):

| Ação | Requisição | Resposta esperada |
| --- | --- | --- |
| Listar produtos | `GET /api/produtos` | Array de `Produto` |
| Criar produto | `POST /api/produtos` com `{ nome, sku, categoria, preco, quantidade, estoqueMinimo, descricao }` | `Produto` criado (`201`) |
| Atualizar produto | `PUT /api/produtos/{id}` com o mesmo corpo (inclui `quantidade` atual, pois o PUT é substituição completa) | `Produto` atualizado |
| Excluir produto | `DELETE /api/produtos/{id}` | `204` sem corpo |
| Registrar movimentação | `POST /api/produtos/{id}/movimentacoes` com `{ tipo: "entrada" \| "saida", quantidade, motivo }` | `Movimentacao` (ou `{ movimentacao, produto }`) |
| Listar movimentações | `GET /api/movimentacoes` | Array de `Movimentacao` |
| Listar alertas | `GET /api/alertas` | Array de `AlertaEstoque` (ou produtos abaixo do mínimo) |
| Listar categorias | `GET /api/categorias` | Array de strings |

Observações:

- O front normaliza aliases de campos (`camelCase`/`snake_case`: `quantidade`/`quantidadeEstoque`, `estoquePosterior`/`estoqueApos`, `criadoEm`/`created_at`, `nome`/`produtoNome` etc.) em `src/lib/api.ts`.
- O `PUT` reenvia o saldo atual do produto. Alterações de estoque feitas por movimentação continuam sendo a fonte de verdade do saldo; se outro usuário movimentar o mesmo produto entre a carga e a edição, recarregue antes de salvar.
- O campo `descricao` é opcional e não é persistido pelo backend atual: após recarregar, produtos vindos da API aparecem sem descrição. O mock local mantém a descrição.
- Erros de negócio (`400`, `404`, `409`) são exibidos como vieram da API (incluindo `detalhes` de validação do backend) e **não** ativam o modo demonstração.

### Modo demonstração (fallback local)

Se a API não responder (erro de rede, timeout de 8s ou resposta `5xx`), o app entra automaticamente em modo demonstração:

- Os dados passam a vir de `src/lib/mock.ts`, persistidos em `localStorage` na chave `stockflow:mock-db:v1` (8 produtos, 8 movimentações e categorias seed com datas relativas ao momento do primeiro acesso).
- Todas as regras (SKU único, estoque insuficiente, validação de payload, saldo após movimentação) são reaplicadas no mock.
- Um banner amarelo no topo avisa que os dados são simulados e oferece "Tentar conectar novamente" (recarrega a página).
- Por 8 segundos após uma falha, novas requisições vão direto para o mock; ao voltar a conectar, o banner some sozinho.

## Estrutura

```
frontend/
├── public/favicon.svg
├── src/
│   ├── components/
│   │   ├── AlertsPanel.tsx      # aba de alertas de estoque mínimo
│   │   ├── ConfirmDialog.tsx    # confirmação de exclusão
│   │   ├── Icons.tsx            # ícones SVG inline
│   │   ├── MockBanner.tsx       # aviso de modo demonstração
│   │   ├── MovementModal.tsx    # formulário de entrada/saída
│   │   ├── MovementsPanel.tsx   # histórico + filtros
│   │   ├── ProductModal.tsx     # formulário de produto
│   │   └── ProductsPanel.tsx    # indicadores + tabela de produtos
│   ├── hooks/useEstoque.ts      # carga (Promise.allSettled), mutações e sincronização
│   ├── lib/
│   │   ├── api.ts               # cliente HTTP, normalização, fallback e evento de status
│   │   ├── format.ts            # moeda, números, datas, status e derivações
│   │   ├── http.ts              # ApiError e mensagemDeErro
│   │   └── mock.ts              # banco simulado em localStorage
│   ├── App.tsx                  # shell, navegação por hash, modais e toasts
│   ├── index.css                # design system (tokens, componentes, responsivo)
│   ├── main.tsx
│   ├── types.ts
│   └── vite-env.d.ts
├── .env.example
├── .oxlintrc.json
├── Dockerfile
├── index.html
├── package.json
├── tsconfig*.json
└── vite.config.ts
```

## Decisões técnicas

- **Sem dependências além de React/Vite/TS/Oxlint** — formulários, modais, toasts, ícones e gráficos de barra são nativos.
- **`Promise.allSettled` na carga inicial** — se produtos falhar, a tela mostra erro com retry; movimentações, alertas e categorias degradam com dados derivados dos produtos em vez de derrubar o painel inteiro.
- **Toasts** confirmam cada operação e limpam o erro; erros de formulário ficam dentro do próprio modal, com foco no primeiro campo inválido.
- **Datas** são exibidas em `pt-BR`; valores monetários em `BRL` via `Intl.NumberFormat`.

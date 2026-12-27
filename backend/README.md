# Backend — Sistema de Gestão de Estoque

API REST em **ASP.NET Core (.NET 10, Minimal APIs)** para cadastro de produtos, movimentações de entrada/saída, alertas de estoque mínimo e categorias. Persistência em **arquivo JSON local** (`data/estoque.json`), sem banco externo.

## Estrutura

```
backend/
├── Program.cs                  # bootstrap, porta, tratamento global de erros
├── backend.csproj              # net10.0, sem pacotes NuGet externos
├── Models/                     # Produto, Movimentacao, DTOs de entrada
├── Services/                   # EstoqueRepositorio (JSON), EstoqueService (regras), ErroApiException
├── Routes/EstoqueRotas.cs      # mapeamento das rotas /api
├── data/                       # gerado em runtime (estoque.json) — ignorado pelo git
├── tests/Estoque.Tests/        # testes xUnit de integração (WebApplicationFactory)
├── Dockerfile                  # multi-stage sdk:10.0 → aspnet:10.0
└── backend.http                # exemplos de requisições
```

## Como rodar

Requisitos: .NET SDK 10 (mesmo TargetFramework do `backend.csproj`).

```bash
cd backend
dotnet run                      # http://localhost:5000 (perfil http do launchSettings)
# ou
PORT=5000 dotnet run --no-launch-profile
```

Variáveis de ambiente:

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `5000` | Porta HTTP (o servidor escuta em `0.0.0.0`) |
| `DATA_DIR` | `<diretório do projeto>/data` | Diretório do `estoque.json` (também aceita a chave de configuração `DataDir`) |

> No primeiro start, `data/estoque.json` é criado com 7 produtos seed (incluindo 3 já abaixo do estoque mínimo). Para zerar os dados, apague o arquivo.

### Testes

```bash
dotnet test tests/Estoque.Tests/Estoque.Tests.csproj
```

Os testes sobem a API em memória (`WebApplicationFactory<Program>`) com um diretório de dados temporário isolado por teste.

### Docker

```bash
docker build -t estoque-backend .
docker run -p 5000:5000 -v estoque_dados:/app/data estoque-backend
```

O `Dockerfile` usa `mcr.microsoft.com/dotnet/sdk:10.0` (build) e `mcr.microsoft.com/dotnet/aspnet:10.0` (runtime), acompanhando o `TargetFramework` `net10.0` do projeto. O volume em `/app/data` preserva o JSON entre reinícios.

## Formato de erro

```json
{ "erro": "Mensagem legível", "detalhes": ["lista opcional de problemas de validação"] }
```

`400` dados inválidos / JSON malformado · `404` recurso ou rota não encontrada · `405` método não permitido · `409` conflito (SKU duplicado, estoque insuficiente) · `500` erro interno.

## Rotas

Base: `/api`. JSON em camelCase. Datas em ISO 8601 UTC.

### `GET /api/health`

```json
{ "status": "ok", "servico": "estoque-api", "timestamp": "2026-12-26T12:00:00Z" }
```

### `GET /api/produtos?categoria=&busca=`

Lista produtos ordenados por `nome`. Filtros opcionais (combináveis): `categoria` (igualdade sem diferenciar maiúsculas/acentos) e `busca` (trecho em `nome`, `sku` ou `categoria`).

```json
[
  {
    "id": 2,
    "nome": "Mouse sem fio Logitech M170",
    "sku": "MS-LOG-002",
    "categoria": "Informática",
    "preco": 69.90,
    "quantidade": 4,
    "estoqueMinimo": 10,
    "criadoEm": "2026-12-26T12:00:00Z",
    "atualizadoEm": "2026-12-26T12:00:00Z",
    "abaixoDoMinimo": true
  }
]
```

### `GET /api/produtos/{id}`

`200` produto · `404` não encontrado.

### `POST /api/produtos`

Corpo:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `nome` | string | obrigatório, 2–120 caracteres |
| `sku` | string | obrigatório, 1–60 caracteres, único (sem diferenciar maiúsculas); salvo em maiúsculas |
| `categoria` | string | obrigatório, 2–80 caracteres |
| `preco` | número | obrigatório, ≥ 0 (arredondado em 2 casas) |
| `quantidade` | inteiro | obrigatório, ≥ 0 |
| `estoqueMinimo` | inteiro | obrigatório, ≥ 0 |

`201` com `Location: /api/produtos/{id}` e o produto criado · `400` validação · `409` SKU já cadastrado.

### `PUT /api/produtos/{id}`

Mesmo corpo do `POST` (substituição completa). `200` produto atualizado · `400` validação · `404` não encontrado · `409` SKU em uso por outro produto.

> A alteração de `quantidade` via `PUT` é um ajuste direto de cadastro e **não** gera movimentação. Para entradas/saídas rastreadas use `POST /api/produtos/{id}/movimentacoes`.

### `DELETE /api/produtos/{id}`

`204` sem corpo · `404` não encontrado. As movimentações históricas do produto são mantidas em `/api/movimentacoes`.

### `POST /api/produtos/{id}/movimentacoes`

Corpo:

| Campo | Tipo | Regra |
| --- | --- | --- |
| `tipo` | string | obrigatório: `"entrada"` ou `"saida"` |
| `quantidade` | inteiro | obrigatório, > 0 |
| `motivo` | string | opcional, até 200 caracteres |

`201`:

```json
{
  "movimentacao": {
    "id": 1,
    "produtoId": 2,
    "produtoNome": "Mouse sem fio Logitech M170",
    "tipo": "saida",
    "quantidade": 9,
    "motivo": "Venda balcão",
    "estoqueAnterior": 14,
    "estoquePosterior": 5,
    "criadoEm": "2026-12-26T12:00:00Z"
  },
  "produto": { "...": "produto com a quantidade já atualizada" }
}
```

Erros: `400` validação · `404` produto não encontrado · `409 { erro }` quando `tipo = "saida"` e `quantidade` > saldo atual (o estoque não é alterado).

### `GET /api/movimentacoes?produtoId=&tipo=`

Lista movimentações (mais recentes primeiro). Filtros opcionais: `produtoId` (inteiro) e `tipo` (`entrada` | `saida`). Resposta: array de movimentações (mesmo formato do item `movimentacao` acima).

### `GET /api/alertas`

Produtos com `quantidade <= estoqueMinimo`, ordenados pela menor folga (`quantidade - estoqueMinimo`) e depois por nome. Mesmo formato de `GET /api/produtos`.

### `GET /api/categorias`

Array de strings com as categorias distintas cadastradas, em ordem alfabética:

```json
["Eletrônicos", "Escritório", "Informática", "Limpeza"]
```

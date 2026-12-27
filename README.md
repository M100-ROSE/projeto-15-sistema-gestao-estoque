# Projeto 15 — Sistema de Gestão de Estoque (StockFlow)

Interface web e API REST para cadastro de produtos, registro de movimentações de entrada/saída, alertas de estoque mínimo e gestão de categorias.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Front-end | React 19 + TypeScript + Vite (CSS próprio, sem bibliotecas de UI/estado) |
| Back-end | C# / ASP.NET Core (.NET 10, Minimal APIs) |
| Persistência | Arquivo JSON local (`data/estoque.json`), com seed inicial de 7 produtos |
| Testes | xUnit + `WebApplicationFactory` no back-end |
| Containers | Docker + Docker Compose |

## Estrutura

```
projeto-15-sistema-gestao-estoque/
├── backend/
│   ├── Models/                   # Produto, Movimentacao e DTOs de entrada
│   ├── Services/                 # EstoqueRepositorio (JSON), EstoqueService (regras)
│   ├── Routes/                   # mapeamento das rotas /api
│   ├── tests/Estoque.Tests/      # testes de integração xUnit
│   ├── Program.cs                # bootstrap, porta e tratamento global de erros
│   ├── backend.csproj            # net10.0, sem pacotes NuGet externos
│   ├── Dockerfile
│   └── README.md                 # contrato completo da API
├── frontend/
│   ├── src/                      # componentes, hooks, lib (api, mock, format) e estilos
│   ├── Dockerfile                # multi-stage: build + vite preview (porta 4173)
│   ├── .env.example
│   └── README.md                 # telas, integração e scripts
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Como rodar

### Back-end (porta 5000)

Requisitos: .NET SDK 10.

```bash
cd backend
dotnet run                      # http://localhost:5000
# ou
PORT=5000 dotnet run --no-launch-profile
```

Testes:

```bash
dotnet test tests/Estoque.Tests/Estoque.Tests.csproj
```

No PowerShell, use `$env:PORT=5000` antes de `dotnet run --no-launch-profile`.

### Front-end (porta 5173)

Requisitos: Node.js 20+ (recomendado 22) e npm.

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Outros scripts: `npm run build` (checagem de tipos + build em `dist/`), `npm run preview` (porta 4173) e `npm run lint` (Oxlint).

### Docker Compose

```bash
docker compose up --build
```

- API: `http://localhost:5000`
- Front-end: `http://localhost:4173` (build de produção servido por `vite preview`)
- Volume `estoque_dados` persistido em `/app/data` (`estoque.json`).

> Em desenvolvimento local o front roda em `5173`; a imagem Docker/documentação interna do front usa `4173` (`vite preview`).

### Variáveis de ambiente

**Backend** (via ambiente, sem arquivo `.env`):

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `PORT` | `5000` | Porta HTTP (o servidor escuta em `0.0.0.0`) |
| `DATA_DIR` | `<projeto>/data` | Diretório do `estoque.json` (também aceita a chave de configuração `DataDir`) |

**Front-end** (`frontend/.env.example` → copie para `.env.local`):

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000` | URL do backend, sem barra no final; lida em tempo de build |

## O que foi testado

- **Back-end:** `dotnet test tests/Estoque.Tests/Estoque.Tests.csproj` — **7/7 testes passando** e build ok (.NET 10). Verificado também nesta finalização.
- **Front-end:** não foi buildado (`npm install`/`npm run build`/`npm run lint`) nem testado em navegador; a revisão foi estática sobre o código e os READMEs internos.
- **Docker:** `Dockerfile`s e `docker-compose.yml` não foram buildados neste ambiente.

## Documentação interna

- [Backend — API, rotas e regras](backend/README.md)
- [Frontend — telas, integração e scripts](frontend/README.md)

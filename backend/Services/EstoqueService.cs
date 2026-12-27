using System.Globalization;
using System.Text;
using Backend.Models;

namespace Backend.Services;

public sealed class ResultadoMovimentacao
{
    public required Movimentacao Movimentacao { get; init; }
    public required Produto Produto { get; init; }
}

/// <summary>Regras de negócio do estoque. Todas as operações são serializadas por um lock.</summary>
public sealed class EstoqueService
{
    private readonly EstoqueRepositorio _repo;
    private readonly object _trava = new();

    public EstoqueService(EstoqueRepositorio repo)
    {
        _repo = repo;
    }

    private static string Normalizar(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor)) return string.Empty;
        var decomposto = valor.Trim().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposto.Length);
        foreach (var c in decomposto)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(char.ToLowerInvariant(c));
            }
        }
        return sb.ToString();
    }

    private static string ValidarObrigatorio(string? valor, string campo, int min, int max, List<string> erros)
    {
        var texto = valor?.Trim() ?? string.Empty;
        if (texto.Length < min || texto.Length > max)
        {
            erros.Add(min <= 1
                ? $"{campo} é obrigatório e deve ter até {max} caracteres"
                : $"{campo} é obrigatório e deve ter entre {min} e {max} caracteres");
        }
        return texto;
    }

    private static (string Nome, string Sku, string Categoria, decimal Preco, int Quantidade, int EstoqueMinimo) ValidarProduto(ProdutoEntrada? entrada)
    {
        var erros = new List<string>();
        if (entrada is null)
        {
            throw new ErroApiException(400, "Dados inválidos", new[] { "Corpo da requisição é obrigatório" });
        }

        var nome = ValidarObrigatorio(entrada.Nome, "nome", 2, 120, erros);
        var sku = ValidarObrigatorio(entrada.Sku, "sku", 1, 60, erros).ToUpperInvariant();
        var categoria = ValidarObrigatorio(entrada.Categoria, "categoria", 2, 80, erros);

        if (entrada.Preco is null) erros.Add("preco é obrigatório");
        else if (entrada.Preco < 0 || entrada.Preco > 1_000_000_000m) erros.Add("preco deve ser um número maior ou igual a zero");

        if (entrada.Quantidade is null) erros.Add("quantidade é obrigatória");
        else if (entrada.Quantidade < 0) erros.Add("quantidade deve ser um inteiro maior ou igual a zero");

        if (entrada.EstoqueMinimo is null) erros.Add("estoqueMinimo é obrigatório");
        else if (entrada.EstoqueMinimo < 0) erros.Add("estoqueMinimo deve ser um inteiro maior ou igual a zero");

        if (erros.Count > 0)
        {
            throw new ErroApiException(400, "Dados inválidos", erros);
        }

        var preco = Math.Round(entrada.Preco!.Value, 2, MidpointRounding.AwayFromZero);
        return (nome, sku, categoria, preco, entrada.Quantidade!.Value, entrada.EstoqueMinimo!.Value);
    }

    public IReadOnlyList<Produto> ListarProdutos(string? categoria, string? busca)
    {
        lock (_trava)
        {
            IEnumerable<Produto> consulta = _repo.Dados.Produtos;

            if (!string.IsNullOrWhiteSpace(categoria))
            {
                var alvo = Normalizar(categoria);
                consulta = consulta.Where(p => Normalizar(p.Categoria) == alvo);
            }

            if (!string.IsNullOrWhiteSpace(busca))
            {
                var alvo = Normalizar(busca);
                consulta = consulta.Where(p =>
                    Normalizar(p.Nome).Contains(alvo) ||
                    Normalizar(p.Sku).Contains(alvo) ||
                    Normalizar(p.Categoria).Contains(alvo));
            }

            return consulta.OrderBy(p => p.Nome, StringComparer.OrdinalIgnoreCase).ToList();
        }
    }

    public Produto ObterProduto(int id)
    {
        lock (_trava)
        {
            return _repo.Dados.Produtos.FirstOrDefault(p => p.Id == id)
                ?? throw new ErroApiException(404, "Produto não encontrado");
        }
    }

    public Produto CriarProduto(ProdutoEntrada? entrada)
    {
        var (nome, sku, categoria, preco, quantidade, estoqueMinimo) = ValidarProduto(entrada);

        lock (_trava)
        {
            if (_repo.Dados.Produtos.Any(p => string.Equals(p.Sku, sku, StringComparison.OrdinalIgnoreCase)))
            {
                throw new ErroApiException(409, $"Já existe um produto cadastrado com o SKU '{sku}'");
            }

            var agora = DateTime.UtcNow;
            var produto = new Produto
            {
                Id = _repo.Dados.ProximoProdutoId++,
                Nome = nome,
                Sku = sku,
                Categoria = categoria,
                Preco = preco,
                Quantidade = quantidade,
                EstoqueMinimo = estoqueMinimo,
                CriadoEm = agora,
                AtualizadoEm = agora,
            };

            _repo.Dados.Produtos.Add(produto);
            _repo.Salvar();
            return produto;
        }
    }

    public Produto AtualizarProduto(int id, ProdutoEntrada? entrada)
    {
        var (nome, sku, categoria, preco, quantidade, estoqueMinimo) = ValidarProduto(entrada);

        lock (_trava)
        {
            var produto = _repo.Dados.Produtos.FirstOrDefault(p => p.Id == id)
                ?? throw new ErroApiException(404, "Produto não encontrado");

            if (_repo.Dados.Produtos.Any(p => p.Id != id && string.Equals(p.Sku, sku, StringComparison.OrdinalIgnoreCase)))
            {
                throw new ErroApiException(409, $"Já existe um produto cadastrado com o SKU '{sku}'");
            }

            produto.Nome = nome;
            produto.Sku = sku;
            produto.Categoria = categoria;
            produto.Preco = preco;
            produto.Quantidade = quantidade;
            produto.EstoqueMinimo = estoqueMinimo;
            produto.AtualizadoEm = DateTime.UtcNow;

            _repo.Salvar();
            return produto;
        }
    }

    public void RemoverProduto(int id)
    {
        lock (_trava)
        {
            var produto = _repo.Dados.Produtos.FirstOrDefault(p => p.Id == id)
                ?? throw new ErroApiException(404, "Produto não encontrado");

            _repo.Dados.Produtos.Remove(produto);
            _repo.Salvar();
        }
    }

    public ResultadoMovimentacao RegistrarMovimentacao(int produtoId, MovimentacaoEntrada? entrada)
    {
        var erros = new List<string>();
        if (entrada is null)
        {
            throw new ErroApiException(400, "Dados inválidos", new[] { "Corpo da requisição é obrigatório" });
        }

        var tipo = (entrada.Tipo ?? string.Empty).Trim().ToLowerInvariant();
        if (tipo != "entrada" && tipo != "saida")
        {
            erros.Add("tipo é obrigatório e deve ser 'entrada' ou 'saida'");
        }

        if (entrada.Quantidade is null) erros.Add("quantidade é obrigatória");
        else if (entrada.Quantidade <= 0) erros.Add("quantidade deve ser um inteiro maior que zero");

        var motivo = entrada.Motivo?.Trim() ?? string.Empty;
        if (motivo.Length > 200) erros.Add("motivo deve ter até 200 caracteres");

        if (erros.Count > 0)
        {
            throw new ErroApiException(400, "Dados inválidos", erros);
        }

        var quantidade = entrada.Quantidade!.Value;

        lock (_trava)
        {
            var produto = _repo.Dados.Produtos.FirstOrDefault(p => p.Id == produtoId)
                ?? throw new ErroApiException(404, "Produto não encontrado");

            var saldoAnterior = produto.Quantidade;
            int saldoPosterior;

            if (tipo == "saida")
            {
                if (quantidade > saldoAnterior)
                {
                    throw new ErroApiException(409, $"Estoque insuficiente: saldo atual de '{produto.Nome}' é {saldoAnterior}");
                }
                saldoPosterior = saldoAnterior - quantidade;
            }
            else
            {
                saldoPosterior = saldoAnterior + quantidade;
            }

            var agora = DateTime.UtcNow;
            var movimentacao = new Movimentacao
            {
                Id = _repo.Dados.ProximaMovimentacaoId++,
                ProdutoId = produto.Id,
                ProdutoNome = produto.Nome,
                Tipo = tipo,
                Quantidade = quantidade,
                Motivo = motivo,
                EstoqueAnterior = saldoAnterior,
                EstoquePosterior = saldoPosterior,
                CriadoEm = agora,
            };

            produto.Quantidade = saldoPosterior;
            produto.AtualizadoEm = agora;
            _repo.Dados.Movimentacoes.Add(movimentacao);
            _repo.Salvar();

            return new ResultadoMovimentacao { Movimentacao = movimentacao, Produto = produto };
        }
    }

    public IReadOnlyList<Movimentacao> ListarMovimentacoes(int? produtoId, string? tipo)
    {
        lock (_trava)
        {
            IEnumerable<Movimentacao> consulta = _repo.Dados.Movimentacoes;

            if (produtoId is not null)
            {
                consulta = consulta.Where(m => m.ProdutoId == produtoId.Value);
            }

            if (!string.IsNullOrWhiteSpace(tipo))
            {
                var alvo = tipo.Trim().ToLowerInvariant();
                consulta = consulta.Where(m => m.Tipo == alvo);
            }

            return consulta
                .OrderByDescending(m => m.CriadoEm)
                .ThenByDescending(m => m.Id)
                .ToList();
        }
    }

    public IReadOnlyList<Produto> ListarAlertas()
    {
        lock (_trava)
        {
            return _repo.Dados.Produtos
                .Where(p => p.Quantidade <= p.EstoqueMinimo)
                .OrderBy(p => p.Quantidade - p.EstoqueMinimo)
                .ThenBy(p => p.Nome, StringComparer.OrdinalIgnoreCase)
                .ToList();
        }
    }

    public IReadOnlyList<string> ListarCategorias()
    {
        lock (_trava)
        {
            return _repo.Dados.Produtos
                .Select(p => p.Categoria)
                .Where(c => !string.IsNullOrWhiteSpace(c))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(c => c, StringComparer.OrdinalIgnoreCase)
                .ToList();
        }
    }
}

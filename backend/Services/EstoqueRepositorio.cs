using System.Text.Encodings.Web;
using System.Text.Json;
using Backend.Models;

namespace Backend.Services;

/// <summary>Estado completo persistido em JSON.</summary>
public class DadosEstoque
{
    public int ProximoProdutoId { get; set; } = 1;
    public int ProximaMovimentacaoId { get; set; } = 1;
    public List<Produto> Produtos { get; set; } = new();
    public List<Movimentacao> Movimentacoes { get; set; } = new();
}

/// <summary>Persistência simples em arquivo JSON local (estoque.json).</summary>
public sealed class EstoqueRepositorio
{
    private readonly string _arquivo;
    private readonly JsonSerializerOptions _json = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    public DadosEstoque Dados { get; }

    public EstoqueRepositorio(string diretorioDados)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(diretorioDados);
        Directory.CreateDirectory(diretorioDados);
        _arquivo = Path.Combine(diretorioDados, "estoque.json");
        Dados = Carregar();
    }

    public string Arquivo => _arquivo;

    private DadosEstoque Carregar()
    {
        if (File.Exists(_arquivo))
        {
            try
            {
                var dados = JsonSerializer.Deserialize<DadosEstoque>(File.ReadAllText(_arquivo), _json);
                if (dados is not null && dados.Produtos is not null && dados.Movimentacoes is not null)
                {
                    return dados;
                }
            }
            catch (JsonException)
            {
                // Arquivo corrompido: recria com os dados seed.
            }
        }

        var inicial = CriarSeed();
        Salvar(inicial);
        return inicial;
    }

    public void Salvar() => Salvar(Dados);

    private void Salvar(DadosEstoque dados)
    {
        var temporario = _arquivo + ".tmp";
        File.WriteAllText(temporario, JsonSerializer.Serialize(dados, _json));
        File.Move(temporario, _arquivo, overwrite: true);
    }

    private static DadosEstoque CriarSeed()
    {
        var agora = DateTime.UtcNow;
        var produtos = new List<Produto>
        {
            new() { Id = 1, Nome = "Notebook Dell Inspiron 15", Sku = "NB-DELL-001", Categoria = "Informática", Preco = 3899.90m, Quantidade = 12, EstoqueMinimo = 5, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 2, Nome = "Mouse sem fio Logitech M170", Sku = "MS-LOG-002", Categoria = "Informática", Preco = 69.90m, Quantidade = 4, EstoqueMinimo = 10, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 3, Nome = "Monitor 24 polegadas Full HD", Sku = "MN-24-003", Categoria = "Eletrônicos", Preco = 899.00m, Quantidade = 8, EstoqueMinimo = 3, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 4, Nome = "Cabo HDMI 2.0 (2 metros)", Sku = "CB-HDMI-004", Categoria = "Eletrônicos", Preco = 29.90m, Quantidade = 0, EstoqueMinimo = 5, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 5, Nome = "Papel Sulfite A4 (resma 500 folhas)", Sku = "PS-A4-005", Categoria = "Escritório", Preco = 27.50m, Quantidade = 8, EstoqueMinimo = 10, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 6, Nome = "Detergente Neutro 500ml", Sku = "DT-500-006", Categoria = "Limpeza", Preco = 3.20m, Quantidade = 40, EstoqueMinimo = 15, CriadoEm = agora, AtualizadoEm = agora },
            new() { Id = 7, Nome = "Teclado mecânico ABNT2", Sku = "TC-MEC-007", Categoria = "Informática", Preco = 349.90m, Quantidade = 10, EstoqueMinimo = 4, CriadoEm = agora, AtualizadoEm = agora },
        };

        return new DadosEstoque
        {
            ProximoProdutoId = produtos.Max(p => p.Id) + 1,
            ProximaMovimentacaoId = 1,
            Produtos = produtos,
            Movimentacoes = new List<Movimentacao>(),
        };
    }
}

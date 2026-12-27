namespace Backend.Models;

/// <summary>Corpo esperado em POST /api/produtos e PUT /api/produtos/{id}.</summary>
public class ProdutoEntrada
{
    public string? Nome { get; set; }
    public string? Sku { get; set; }
    public string? Categoria { get; set; }
    public decimal? Preco { get; set; }
    public int? Quantidade { get; set; }
    public int? EstoqueMinimo { get; set; }
}

/// <summary>Corpo esperado em POST /api/produtos/{id}/movimentacoes.</summary>
public class MovimentacaoEntrada
{
    public string? Tipo { get; set; }
    public int? Quantidade { get; set; }
    public string? Motivo { get; set; }
}

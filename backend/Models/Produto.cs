namespace Backend.Models;

public class Produto
{
    public int Id { get; set; }
    public string Nome { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public string Categoria { get; set; } = string.Empty;
    public decimal Preco { get; set; }
    public int Quantidade { get; set; }
    public int EstoqueMinimo { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }

    /// <summary>Indica que o produto está com estoque igual ou abaixo do mínimo.</summary>
    public bool AbaixoDoMinimo => Quantidade <= EstoqueMinimo;
}

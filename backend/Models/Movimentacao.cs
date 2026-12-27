namespace Backend.Models;

public class Movimentacao
{
    public int Id { get; set; }
    public int ProdutoId { get; set; }
    public string ProdutoNome { get; set; } = string.Empty;
    public string Tipo { get; set; } = string.Empty;
    public int Quantidade { get; set; }
    public string Motivo { get; set; } = string.Empty;
    public int EstoqueAnterior { get; set; }
    public int EstoquePosterior { get; set; }
    public DateTime CriadoEm { get; set; }
}

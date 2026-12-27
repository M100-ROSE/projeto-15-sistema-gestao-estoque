using Backend.Models;
using Backend.Services;

namespace Backend.Routes;

public static class EstoqueRotas
{
    public static void Mapear(WebApplication app)
    {
        // GET /api/health
        app.MapGet("/api/health", () => Results.Json(new
        {
            status = "ok",
            servico = "estoque-api",
            timestamp = DateTime.UtcNow,
        }));

        // GET /api/produtos?categoria=&busca=
        app.MapGet("/api/produtos", (EstoqueService servico, string? categoria, string? busca) =>
            Results.Ok(servico.ListarProdutos(categoria, busca)));

        // GET /api/produtos/{id}
        app.MapGet("/api/produtos/{id:int}", (EstoqueService servico, int id) =>
            Results.Ok(servico.ObterProduto(id)));

        // POST /api/produtos
        app.MapPost("/api/produtos", (EstoqueService servico, ProdutoEntrada entrada) =>
        {
            var produto = servico.CriarProduto(entrada);
            return Results.Created($"/api/produtos/{produto.Id}", produto);
        });

        // PUT /api/produtos/{id}
        app.MapPut("/api/produtos/{id:int}", (EstoqueService servico, int id, ProdutoEntrada entrada) =>
            Results.Ok(servico.AtualizarProduto(id, entrada)));

        // DELETE /api/produtos/{id}
        app.MapDelete("/api/produtos/{id:int}", (EstoqueService servico, int id) =>
        {
            servico.RemoverProduto(id);
            return Results.NoContent();
        });

        // POST /api/produtos/{id}/movimentacoes
        app.MapPost("/api/produtos/{id:int}/movimentacoes", (EstoqueService servico, int id, MovimentacaoEntrada entrada) =>
        {
            var resultado = servico.RegistrarMovimentacao(id, entrada);
            return Results.Created($"/api/produtos/{id}/movimentacoes", resultado);
        });

        // GET /api/movimentacoes?produtoId=&tipo=
        app.MapGet("/api/movimentacoes", (EstoqueService servico, int? produtoId, string? tipo) =>
            Results.Ok(servico.ListarMovimentacoes(produtoId, tipo)));

        // GET /api/alertas
        app.MapGet("/api/alertas", (EstoqueService servico) =>
            Results.Ok(servico.ListarAlertas()));

        // GET /api/categorias
        app.MapGet("/api/categorias", (EstoqueService servico) =>
            Results.Ok(servico.ListarCategorias()));

        // Qualquer outra rota
        app.MapFallback(() => Results.Json(new { erro = "Rota não encontrada" }, statusCode: StatusCodes.Status404NotFound));
    }
}

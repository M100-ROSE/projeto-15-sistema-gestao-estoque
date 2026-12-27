using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Xunit;

namespace Estoque.Tests;

public class EstoqueApiTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
    {
        var corpo = await resposta.Content.ReadAsStringAsync();
        return JsonDocument.Parse(corpo).RootElement.Clone();
    }

    [Fact]
    public async Task Health_RetornaStatusOk()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var resposta = await cliente.GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var corpo = await LerJsonAsync(resposta);
        Assert.Equal("ok", corpo.GetProperty("status").GetString());
        Assert.Equal("estoque-api", corpo.GetProperty("servico").GetString());
    }

    [Fact]
    public async Task Produtos_ListaSeedEAplicaFiltros()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var todos = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/produtos", Json);
        Assert.NotNull(todos);
        Assert.True(todos!.Count >= 7);
        Assert.Contains(todos, p => p.GetProperty("sku").GetString() == "NB-DELL-001");

        var porCategoria = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/produtos?categoria=inform%C3%A1tica", Json);
        Assert.NotNull(porCategoria);
        Assert.NotEmpty(porCategoria!);
        Assert.All(porCategoria!, p => Assert.Equal("Informática", p.GetProperty("categoria").GetString()));

        var porBusca = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/produtos?busca=monitor", Json);
        Assert.NotNull(porBusca);
        Assert.Single(porBusca!, p => p.GetProperty("sku").GetString() == "MN-24-003");

        var semResultado = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/produtos?busca=inexistente-xyz", Json);
        Assert.Empty(semResultado!);
    }

    [Fact]
    public async Task CriarProduto_ValidaDadosEDuplicidadeDeSku()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var criadoResp = await cliente.PostAsJsonAsync("/api/produtos", new
        {
            nome = "  Headset Gamer  ",
            sku = "hs-gam-008",
            categoria = "Informática",
            preco = 199.9m,
            quantidade = 6,
            estoqueMinimo = 3,
        });
        Assert.Equal(HttpStatusCode.Created, criadoResp.StatusCode);
        var criado = await LerJsonAsync(criadoResp);
        var id = criado.GetProperty("id").GetInt32();
        Assert.Equal("Headset Gamer", criado.GetProperty("nome").GetString());
        Assert.Equal("HS-GAM-008", criado.GetProperty("sku").GetString());
        Assert.Equal(6, criado.GetProperty("quantidade").GetInt32());
        Assert.False(criado.GetProperty("abaixoDoMinimo").GetBoolean());

        // SKU duplicado (sem diferenciar maiúsculas) -> 409
        var duplicado = await cliente.PostAsJsonAsync("/api/produtos", new
        {
            nome = "Outro headset",
            sku = "HS-GAM-008",
            categoria = "Informática",
            preco = 100m,
            quantidade = 1,
            estoqueMinimo = 1,
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicado.StatusCode);
        Assert.False(string.IsNullOrWhiteSpace((await LerJsonAsync(duplicado)).GetProperty("erro").GetString()));

        // Dados inválidos -> 400 com detalhes
        var invalido = await cliente.PostAsJsonAsync("/api/produtos", new
        {
            nome = "X",
            sku = "",
            preco = -1m,
            quantidade = -5,
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalido.StatusCode);
        var corpoInvalido = await LerJsonAsync(invalido);
        Assert.Equal("Dados inválidos", corpoInvalido.GetProperty("erro").GetString());
        Assert.True(corpoInvalido.GetProperty("detalhes").GetArrayLength() >= 4);

        // Consulta individual e persistência em JSON
        var buscado = await cliente.GetFromJsonAsync<JsonElement>($"/api/produtos/{id}", Json);
        Assert.Equal("HS-GAM-008", buscado.GetProperty("sku").GetString());
        Assert.True(File.Exists(Path.Combine(fabrica.DiretorioDados, "estoque.json")));
    }

    [Fact]
    public async Task AtualizarERemoverProduto_Funcionam()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var atualizacao = await cliente.PutAsJsonAsync("/api/produtos/7", new
        {
            nome = "Teclado mecânico ABNT2 RGB",
            sku = "TC-MEC-007",
            categoria = "Informática",
            preco = 399.9m,
            quantidade = 9,
            estoqueMinimo = 4,
        });
        Assert.Equal(HttpStatusCode.OK, atualizacao.StatusCode);
        var atualizado = await LerJsonAsync(atualizacao);
        Assert.Equal("Teclado mecânico ABNT2 RGB", atualizado.GetProperty("nome").GetString());
        Assert.Equal(399.9m, atualizado.GetProperty("preco").GetDecimal());
        Assert.Equal(9, atualizado.GetProperty("quantidade").GetInt32());

        // SKU em conflito com outro produto -> 409
        var conflito = await cliente.PutAsJsonAsync("/api/produtos/7", new
        {
            nome = "Teclado",
            sku = "NB-DELL-001",
            categoria = "Informática",
            preco = 10m,
            quantidade = 1,
            estoqueMinimo = 1,
        });
        Assert.Equal(HttpStatusCode.Conflict, conflito.StatusCode);

        // Produto inexistente -> 404
        var inexistente = await cliente.PutAsJsonAsync("/api/produtos/9999", new
        {
            nome = "Fantasma",
            sku = "GHOST-1",
            categoria = "Geral",
            preco = 1m,
            quantidade = 1,
            estoqueMinimo = 1,
        });
        Assert.Equal(HttpStatusCode.NotFound, inexistente.StatusCode);

        // Remoção
        var remocao = await cliente.DeleteAsync("/api/produtos/7");
        Assert.Equal(HttpStatusCode.NoContent, remocao.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await cliente.GetAsync("/api/produtos/7")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await cliente.DeleteAsync("/api/produtos/7")).StatusCode);
    }

    [Fact]
    public async Task Movimentacoes_AtualizamEstoqueERecusamSaidaMaiorQueSaldo()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();
        // Produto 2: Mouse sem fio, quantidade inicial 4, mínimo 10

        var entrada = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new
        {
            tipo = "entrada",
            quantidade = 10,
            motivo = "Reposição do fornecedor",
        });
        Assert.Equal(HttpStatusCode.Created, entrada.StatusCode);
        var corpoEntrada = await LerJsonAsync(entrada);
        var movEntrada = corpoEntrada.GetProperty("movimentacao");
        Assert.Equal("entrada", movEntrada.GetProperty("tipo").GetString());
        Assert.Equal(4, movEntrada.GetProperty("estoqueAnterior").GetInt32());
        Assert.Equal(14, movEntrada.GetProperty("estoquePosterior").GetInt32());
        Assert.Equal(14, corpoEntrada.GetProperty("produto").GetProperty("quantidade").GetInt32());

        var saida = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new
        {
            tipo = "saida",
            quantidade = 9,
            motivo = "Venda balcão",
        });
        Assert.Equal(HttpStatusCode.Created, saida.StatusCode);
        var corpoSaida = await LerJsonAsync(saida);
        Assert.Equal(5, corpoSaida.GetProperty("produto").GetProperty("quantidade").GetInt32());
        Assert.True(corpoSaida.GetProperty("produto").GetProperty("abaixoDoMinimo").GetBoolean());

        // Saída maior que o saldo (5) -> 409 e estoque permanece 5
        var excesso = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new
        {
            tipo = "saida",
            quantidade = 6,
            motivo = "Venda inválida",
        });
        Assert.Equal(HttpStatusCode.Conflict, excesso.StatusCode);
        var corpoExcesso = await LerJsonAsync(excesso);
        Assert.Contains("Estoque insuficiente", corpoExcesso.GetProperty("erro").GetString());
        var produtoAposExcesso = await cliente.GetFromJsonAsync<JsonElement>("/api/produtos/2", Json);
        Assert.Equal(5, produtoAposExcesso.GetProperty("quantidade").GetInt32());

        // Validações
        var tipoInvalido = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new { tipo = "transferencia", quantidade = 1 });
        Assert.Equal(HttpStatusCode.BadRequest, tipoInvalido.StatusCode);
        var quantidadeZero = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new { tipo = "entrada", quantidade = 0 });
        Assert.Equal(HttpStatusCode.BadRequest, quantidadeZero.StatusCode);
        var produtoInexistente = await cliente.PostAsJsonAsync("/api/produtos/9999/movimentacoes", new { tipo = "entrada", quantidade = 1 });
        Assert.Equal(HttpStatusCode.NotFound, produtoInexistente.StatusCode);

        // Listagem e filtros
        var todas = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/movimentacoes", Json);
        Assert.Equal(2, todas!.Count);

        var somenteEntradas = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/movimentacoes?tipo=entrada", Json);
        Assert.Single(somenteEntradas!);
        Assert.Equal("entrada", somenteEntradas![0].GetProperty("tipo").GetString());

        var doProduto = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/movimentacoes?produtoId=2&tipo=saida", Json);
        Assert.Single(doProduto!);
        Assert.Equal(9, doProduto![0].GetProperty("quantidade").GetInt32());

        var deOutroProduto = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/movimentacoes?produtoId=1", Json);
        Assert.Empty(deOutroProduto!);
    }

    [Fact]
    public async Task AlertasECategorias_RefletemEstadoDoEstoque()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var alertas = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/alertas", Json);
        Assert.NotNull(alertas);
        var ids = alertas!.Select(a => a.GetProperty("id").GetInt32()).ToHashSet();
        Assert.Contains(2, ids); // 4 <= 10
        Assert.Contains(4, ids); // 0 <= 5
        Assert.Contains(5, ids); // 8 <= 10
        Assert.DoesNotContain(1, ids); // 12 > 5
        Assert.All(alertas!, a => Assert.True(a.GetProperty("quantidade").GetInt32() <= a.GetProperty("estoqueMinimo").GetInt32()));

        // Repõe o produto 2 (4 -> 11) e ele sai dos alertas
        var entrada = await cliente.PostAsJsonAsync("/api/produtos/2/movimentacoes", new { tipo = "entrada", quantidade = 7, motivo = "Reposição" });
        Assert.Equal(HttpStatusCode.Created, entrada.StatusCode);

        var alertasDepois = await cliente.GetFromJsonAsync<List<JsonElement>>("/api/alertas", Json);
        var idsDepois = alertasDepois!.Select(a => a.GetProperty("id").GetInt32()).ToHashSet();
        Assert.DoesNotContain(2, idsDepois);
        Assert.Contains(4, idsDepois);

        var categorias = await cliente.GetFromJsonAsync<List<string>>("/api/categorias", Json);
        Assert.Equal(new[] { "Eletrônicos", "Escritório", "Informática", "Limpeza" }, categorias);
    }

    [Fact]
    public async Task ErrosDeRequisicao_RetornamJson()
    {
        using var fabrica = new ApiFactory();
        var cliente = fabrica.CreateClient();

        var rotaInexistente = await cliente.GetAsync("/api/nao-existe");
        Assert.Equal(HttpStatusCode.NotFound, rotaInexistente.StatusCode);
        Assert.False(string.IsNullOrWhiteSpace((await LerJsonAsync(rotaInexistente)).GetProperty("erro").GetString()));

        using var corpoInvalido = new StringContent("{ isso não é json", Encoding.UTF8, "application/json");
        var jsonInvalido = await cliente.PostAsync("/api/produtos", corpoInvalido);
        Assert.Equal(HttpStatusCode.BadRequest, jsonInvalido.StatusCode);
        Assert.False(string.IsNullOrWhiteSpace((await LerJsonAsync(jsonInvalido)).GetProperty("erro").GetString()));

        var produtoInexistente = await cliente.GetAsync("/api/produtos/12345");
        Assert.Equal(HttpStatusCode.NotFound, produtoInexistente.StatusCode);
        Assert.Equal("Produto não encontrado", (await LerJsonAsync(produtoInexistente)).GetProperty("erro").GetString());
    }
}

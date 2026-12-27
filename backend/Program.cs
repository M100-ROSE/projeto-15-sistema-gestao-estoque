using System.Text.Encodings.Web;
using System.Text.Json;
using Backend.Routes;
using Backend.Services;
using Microsoft.AspNetCore.Diagnostics;

var builder = WebApplication.CreateBuilder(args);

// Porta configurável via variável de ambiente PORT (padrão 5000).
var porta = Environment.GetEnvironmentVariable("PORT") ?? builder.Configuration["PORT"] ?? "5000";
builder.WebHost.UseUrls($"http://0.0.0.0:{porta}");

// Diretório dos dados JSON: DataDir (config) > DATA_DIR (env) > <ContentRoot>/data
var diretorioDados = builder.Configuration["DataDir"] ?? Environment.GetEnvironmentVariable("DATA_DIR");
if (string.IsNullOrWhiteSpace(diretorioDados))
{
    diretorioDados = Path.Combine(builder.Environment.ContentRootPath, "data");
}
else if (!Path.IsPathRooted(diretorioDados))
{
    diretorioDados = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, diretorioDados));
}

builder.Services.AddSingleton(new EstoqueRepositorio(diretorioDados));
builder.Services.AddSingleton<EstoqueService>();

builder.Services.ConfigureHttpJsonOptions(opcoes =>
{
    opcoes.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    opcoes.SerializerOptions.Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping;
});

var app = builder.Build();

// Tratamento centralizado de erros: sempre JSON { erro, detalhes? }
app.Use(async (contexto, proximo) =>
{
    try
    {
        await proximo();

        // O binding de JSON do minimal API responde 400 "vazio" para corpo malformado/tipos errados.
        if (!contexto.Response.HasStarted && string.IsNullOrEmpty(contexto.Response.ContentType))
        {
            if (contexto.Response.StatusCode == StatusCodes.Status400BadRequest)
            {
                await contexto.Response.WriteAsJsonAsync(new { erro = "Requisição inválida: JSON malformado ou tipos incorretos" });
            }
            else if (contexto.Response.StatusCode == StatusCodes.Status405MethodNotAllowed)
            {
                await contexto.Response.WriteAsJsonAsync(new { erro = "Método não permitido para esta rota" });
            }
        }
    }
    catch (ErroApiException ex)
    {
        if (contexto.Response.HasStarted) throw;
        contexto.Response.StatusCode = ex.Status;
        await contexto.Response.WriteAsJsonAsync(new { erro = ex.Message, detalhes = ex.Detalhes });
    }
    catch (BadHttpRequestException)
    {
        if (contexto.Response.HasStarted) throw;
        contexto.Response.StatusCode = StatusCodes.Status400BadRequest;
        await contexto.Response.WriteAsJsonAsync(new { erro = "Requisição inválida: JSON malformado ou tipos incorretos" });
    }
    catch (Exception ex)
    {
        if (contexto.Response.HasStarted) throw;
        app.Logger.LogError(ex, "Erro não tratado");
        contexto.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await contexto.Response.WriteAsJsonAsync(new { erro = "Erro interno do servidor" });
    }
});

EstoqueRotas.Mapear(app);

app.Run();

// Necessário para os testes de integração (WebApplicationFactory<Program>).
public partial class Program { }

using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Estoque.Tests;

/// <summary>Sobe a API em memória (TestServer) usando um diretório temporário isolado para os dados JSON.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public string DiretorioDados { get; } =
        Path.Combine(Path.GetTempPath(), "estoque-testes-" + Guid.NewGuid().ToString("N"));

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("DataDir", DiretorioDados);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (!disposing) return;

        try
        {
            if (Directory.Exists(DiretorioDados)) Directory.Delete(DiretorioDados, recursive: true);
        }
        catch (IOException)
        {
            // Arquivo temporário ainda em uso pelo SO: ignora.
        }
    }
}

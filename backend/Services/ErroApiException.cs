namespace Backend.Services;

/// <summary>Erro de negócio/validação convertido em resposta JSON pelo middleware global.</summary>
public sealed class ErroApiException : Exception
{
    public int Status { get; }
    public IReadOnlyList<string>? Detalhes { get; }

    public ErroApiException(int status, string mensagem, IReadOnlyList<string>? detalhes = null)
        : base(mensagem)
    {
        Status = status;
        Detalhes = detalhes;
    }
}

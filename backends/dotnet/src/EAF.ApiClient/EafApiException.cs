using EAF.Shared.Responses;

namespace EAF.ApiClient;

/// <summary>
/// Exception thrown when an EAF API request fails with a non-success HTTP status code.
/// </summary>
public sealed class EafApiException : HttpRequestException
{
    /// <summary>
    /// The structured error response from the API, if available.
    /// </summary>
    public ErrorResponse? Error { get; }

    /// <summary>
    /// The machine-readable error code from the API response, if available.
    /// </summary>
    public string? ErrorCode => Error?.Code;

    public EafApiException(string message, int statusCode, ErrorResponse? error = null)
        : base(message, inner: null, (System.Net.HttpStatusCode)statusCode)
    {
        Error = error;
    }
}

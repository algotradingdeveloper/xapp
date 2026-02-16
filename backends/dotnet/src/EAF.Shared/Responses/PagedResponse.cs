using System.Text.Json.Serialization;

namespace EAF.Shared.Responses;

/// <summary>
/// A generic paginated response wrapper for list endpoints.
/// </summary>
/// <typeparam name="T">The type of items in the page.</typeparam>
public sealed record PagedResponse<T>
{
    [JsonPropertyName("items")]
    public required List<T> Items { get; init; }

    [JsonPropertyName("page")]
    public required int Page { get; init; }

    [JsonPropertyName("pageSize")]
    public required int PageSize { get; init; }

    [JsonPropertyName("totalCount")]
    public required long TotalCount { get; init; }

    [JsonPropertyName("totalPages")]
    public required int TotalPages { get; init; }

    [JsonPropertyName("hasNextPage")]
    public required bool HasNextPage { get; init; }

    [JsonPropertyName("hasPreviousPage")]
    public required bool HasPreviousPage { get; init; }

    /// <summary>
    /// Creates a <see cref="PagedResponse{T}"/> from a collection, page number, page size, and total count.
    /// </summary>
    [System.Diagnostics.CodeAnalysis.SuppressMessage("Design", "CA1000:Do not declare static members on generic types")]
    public static PagedResponse<T> Create(List<T> items, int page, int pageSize, long totalCount)
    {
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        return new PagedResponse<T>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            TotalPages = totalPages,
            HasNextPage = page < totalPages,
            HasPreviousPage = page > 1
        };
    }
}

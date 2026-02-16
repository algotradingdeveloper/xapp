namespace EAF.Core.Pagination;

/// <summary>
/// Specifies the sort direction for query results.
/// </summary>
public enum SortDirection
{
    /// <summary>Sort in ascending order.</summary>
    Asc,

    /// <summary>Sort in descending order.</summary>
    Desc
}

/// <summary>
/// Represents a request for a paged, sortable, and searchable subset of data.
/// </summary>
public class PagedRequest
{
    /// <summary>
    /// Gets or sets the page number (1-based). Defaults to 1.
    /// </summary>
    public int Page { get; set; } = 1;

    /// <summary>
    /// Gets or sets the number of items per page. Defaults to 20.
    /// </summary>
    public int PageSize { get; set; } = 20;

    /// <summary>
    /// Gets or sets the property name to sort by, or <c>null</c> for default ordering.
    /// </summary>
    public string? SortBy { get; set; }

    /// <summary>
    /// Gets or sets the sort direction. Defaults to <see cref="Pagination.SortDirection.Asc"/>.
    /// </summary>
    public SortDirection SortDirection { get; set; } = SortDirection.Asc;

    /// <summary>
    /// Gets or sets a free-text search term to filter results, or <c>null</c> for no filtering.
    /// </summary>
    public string? Search { get; set; }
}

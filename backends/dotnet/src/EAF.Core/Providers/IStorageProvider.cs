namespace EAF.Core.Providers;

/// <summary>
/// Provides an abstraction for blob/object storage operations such as
/// uploading, downloading, deleting, and generating URLs for stored objects.
/// </summary>
public interface IStorageProvider
{
    /// <summary>
    /// Uploads a blob to the specified container with the given blob name.
    /// </summary>
    /// <param name="containerName">The name of the storage container or bucket.</param>
    /// <param name="blobName">The name (key) of the blob within the container.</param>
    /// <param name="stream">The stream containing the blob data to upload.</param>
    /// <param name="contentType">The MIME content type of the blob (e.g., "application/pdf").</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The URI of the uploaded blob.</returns>
    Task<Uri> UploadAsync(string containerName, string blobName, Stream stream, string contentType, CancellationToken ct = default);

    /// <summary>
    /// Downloads a blob from the specified container.
    /// </summary>
    /// <param name="containerName">The name of the storage container or bucket.</param>
    /// <param name="blobName">The name (key) of the blob within the container.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>A stream containing the blob data. The caller is responsible for disposing the stream.</returns>
    Task<Stream> DownloadAsync(string containerName, string blobName, CancellationToken ct = default);

    /// <summary>
    /// Deletes a blob from the specified container.
    /// </summary>
    /// <param name="containerName">The name of the storage container or bucket.</param>
    /// <param name="blobName">The name (key) of the blob within the container.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task DeleteAsync(string containerName, string blobName, CancellationToken ct = default);

    /// <summary>
    /// Generates a URL for accessing the specified blob. The URL may be pre-signed
    /// with an expiration for secured access.
    /// </summary>
    /// <param name="containerName">The name of the storage container or bucket.</param>
    /// <param name="blobName">The name (key) of the blob within the container.</param>
    /// <param name="expiry">Optional expiration duration for the generated URL. If <c>null</c>, the URL does not expire.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>The URL string for accessing the blob.</returns>
    Task<string> GetUrlAsync(string containerName, string blobName, TimeSpan? expiry = null, CancellationToken ct = default);
}

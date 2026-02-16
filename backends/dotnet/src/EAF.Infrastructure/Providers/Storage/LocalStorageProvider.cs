using EAF.Core.Providers;
using Microsoft.Extensions.Logging;

namespace EAF.Infrastructure.Providers.Storage;

/// <summary>
/// Local filesystem storage provider for development and testing.
/// Stores blobs in a configurable base directory, organized by container name.
/// Not suitable for production deployments; use an object storage service instead.
/// </summary>
public sealed class LocalStorageProvider : IStorageProvider
{
    private readonly string _basePath;
    private readonly ILogger<LocalStorageProvider> _logger;

    public LocalStorageProvider(string basePath, ILogger<LocalStorageProvider> logger)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(basePath);

        _basePath = Path.GetFullPath(basePath);
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<Uri> UploadAsync(
        string containerName,
        string blobName,
        Stream stream,
        string contentType,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(containerName);
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);
        ArgumentNullException.ThrowIfNull(stream);

        var filePath = GetFilePath(containerName, blobName);
        var directory = Path.GetDirectoryName(filePath)!;

        Directory.CreateDirectory(directory);

        await using var fileStream = new FileStream(filePath, FileMode.Create, FileAccess.Write, FileShare.None);
        await stream.CopyToAsync(fileStream, ct);

        _logger.LogDebug("Uploaded blob {Container}/{Blob} to {Path}", containerName, blobName, filePath);

        return new Uri($"file://{filePath}");
    }

    /// <inheritdoc />
    public Task<Stream> DownloadAsync(
        string containerName,
        string blobName,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(containerName);
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);

        var filePath = GetFilePath(containerName, blobName);

        if (!File.Exists(filePath))
        {
            throw new FileNotFoundException($"Blob '{containerName}/{blobName}' not found.", filePath);
        }

        Stream stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return Task.FromResult(stream);
    }

    /// <inheritdoc />
    public Task DeleteAsync(
        string containerName,
        string blobName,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(containerName);
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);

        var filePath = GetFilePath(containerName, blobName);

        if (File.Exists(filePath))
        {
            File.Delete(filePath);
            _logger.LogDebug("Deleted blob {Container}/{Blob} at {Path}", containerName, blobName, filePath);
        }

        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task<string> GetUrlAsync(
        string containerName,
        string blobName,
        TimeSpan? expiry = null,
        CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(containerName);
        ArgumentException.ThrowIfNullOrWhiteSpace(blobName);

        var filePath = GetFilePath(containerName, blobName);

        if (!File.Exists(filePath))
        {
            throw new FileNotFoundException($"Blob '{containerName}/{blobName}' not found.", filePath);
        }

        // Local storage does not support signed/expiring URLs. Return a file URI.
        return Task.FromResult($"file://{filePath}");
    }

    private string GetFilePath(string containerName, string blobName)
    {
        // Sanitize path components to prevent directory traversal.
        var safeContainer = Path.GetFileName(containerName);
        var safeBlob = blobName.Replace("..", string.Empty);

        return Path.Combine(_basePath, safeContainer, safeBlob);
    }
}

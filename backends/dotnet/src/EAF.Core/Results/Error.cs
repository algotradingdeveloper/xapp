namespace EAF.Core.Results;

/// <summary>
/// Classifies the type of error that occurred.
/// </summary>
public enum ErrorType
{
    /// <summary>One or more input values failed validation.</summary>
    Validation,

    /// <summary>The requested resource was not found.</summary>
    NotFound,

    /// <summary>The operation conflicts with the current state of the resource.</summary>
    Conflict,

    /// <summary>The caller is not authenticated.</summary>
    Unauthorized,

    /// <summary>The caller is authenticated but lacks the required permissions.</summary>
    Forbidden,

    /// <summary>An unexpected internal error occurred.</summary>
    Internal
}

/// <summary>
/// Represents a structured error with a machine-readable code, a human-readable message,
/// and a classification type for mapping to HTTP status codes or error categories.
/// </summary>
/// <param name="Code">A machine-readable error code (e.g., "User.NotFound").</param>
/// <param name="Message">A human-readable description of the error.</param>
/// <param name="Type">The classification of this error.</param>
public sealed record AppError(string Code, string Message, ErrorType Type)
{
    /// <summary>
    /// Creates a validation error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.Validation"/>.</returns>
    public static AppError Validation(string code, string message) => new(code, message, ErrorType.Validation);

    /// <summary>
    /// Creates a not-found error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.NotFound"/>.</returns>
    public static AppError NotFound(string code, string message) => new(code, message, ErrorType.NotFound);

    /// <summary>
    /// Creates a conflict error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.Conflict"/>.</returns>
    public static AppError Conflict(string code, string message) => new(code, message, ErrorType.Conflict);

    /// <summary>
    /// Creates an unauthorized error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.Unauthorized"/>.</returns>
    public static AppError Unauthorized(string code, string message) => new(code, message, ErrorType.Unauthorized);

    /// <summary>
    /// Creates a forbidden error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.Forbidden"/>.</returns>
    public static AppError Forbidden(string code, string message) => new(code, message, ErrorType.Forbidden);

    /// <summary>
    /// Creates an internal error.
    /// </summary>
    /// <param name="code">The error code.</param>
    /// <param name="message">The error message.</param>
    /// <returns>A new <see cref="AppError"/> with <see cref="ErrorType.Internal"/>.</returns>
    public static AppError Internal(string code, string message) => new(code, message, ErrorType.Internal);
}

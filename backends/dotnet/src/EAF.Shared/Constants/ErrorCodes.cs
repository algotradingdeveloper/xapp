namespace EAF.Shared.Constants;

/// <summary>
/// Standardized error codes returned in API error responses.
/// These codes allow clients to programmatically handle specific error conditions.
/// </summary>
public static class ErrorCodes
{
    // --- Validation ---

    /// <summary>
    /// One or more request fields failed validation.
    /// </summary>
    public const string ValidationFailed = "VALIDATION_FAILED";

    // --- Resource ---

    /// <summary>
    /// The requested resource was not found.
    /// </summary>
    public const string NotFound = "NOT_FOUND";

    /// <summary>
    /// A resource with the same unique constraint already exists.
    /// </summary>
    public const string Conflict = "CONFLICT";

    // --- Authentication ---

    /// <summary>
    /// The request lacks valid authentication credentials.
    /// </summary>
    public const string Unauthorized = "UNAUTHORIZED";

    /// <summary>
    /// The provided credentials (email/password) are invalid.
    /// </summary>
    public const string InvalidCredentials = "INVALID_CREDENTIALS";

    /// <summary>
    /// The user's account has been locked due to too many failed authentication attempts.
    /// </summary>
    public const string AccountLocked = "ACCOUNT_LOCKED";

    /// <summary>
    /// The user's account has been disabled by an administrator.
    /// </summary>
    public const string AccountDisabled = "ACCOUNT_DISABLED";

    // --- Authorization ---

    /// <summary>
    /// The authenticated user does not have permission to perform this action.
    /// </summary>
    public const string Forbidden = "FORBIDDEN";

    // --- MFA ---

    /// <summary>
    /// Multi-factor authentication is required to complete the login.
    /// </summary>
    public const string MfaRequired = "MFA_REQUIRED";

    /// <summary>
    /// The provided MFA code is invalid or expired.
    /// </summary>
    public const string MfaInvalid = "MFA_INVALID";

    // --- Tokens ---

    /// <summary>
    /// The provided token (access, refresh, or reset) has expired.
    /// </summary>
    public const string TokenExpired = "TOKEN_EXPIRED";

    /// <summary>
    /// The provided token is malformed, revoked, or otherwise invalid.
    /// </summary>
    public const string TokenInvalid = "TOKEN_INVALID";

    // --- Rate Limiting ---

    /// <summary>
    /// The client has exceeded the allowed request rate.
    /// </summary>
    public const string RateLimitExceeded = "RATE_LIMIT_EXCEEDED";

    // --- Server ---

    /// <summary>
    /// An unexpected internal server error occurred.
    /// </summary>
    public const string InternalError = "INTERNAL_ERROR";

    /// <summary>
    /// The service is temporarily unavailable.
    /// </summary>
    public const string ServiceUnavailable = "SERVICE_UNAVAILABLE";
}

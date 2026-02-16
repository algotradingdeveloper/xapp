using EAF.Core.Auth;

namespace EAF.Infrastructure.Auth;

/// <summary>
/// Password hasher implementation using BCrypt with a configurable work factor.
/// BCrypt automatically handles salt generation and embeds the salt in the output hash.
/// </summary>
public sealed class BcryptPasswordHasher : IPasswordHasher
{
    private const int WorkFactor = 12;

    /// <inheritdoc />
    public string Hash(string password)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(password);

        return BCrypt.Net.BCrypt.HashPassword(password, workFactor: WorkFactor);
    }

    /// <inheritdoc />
    public bool Verify(string password, string hash)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(password);
        ArgumentException.ThrowIfNullOrWhiteSpace(hash);

        try
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
        catch (BCrypt.Net.SaltParseException)
        {
            // Invalid hash format; treat as non-matching.
            return false;
        }
    }
}

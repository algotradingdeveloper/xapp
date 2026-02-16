namespace EAF.Core.Auth;

/// <summary>
/// Provides password hashing and verification operations using a secure one-way hash algorithm.
/// </summary>
public interface IPasswordHasher
{
    /// <summary>
    /// Hashes a plain-text password using a secure algorithm with a generated salt.
    /// </summary>
    /// <param name="password">The plain-text password to hash.</param>
    /// <returns>The hashed password string, including the salt and algorithm metadata.</returns>
    string Hash(string password);

    /// <summary>
    /// Verifies a plain-text password against a previously hashed password.
    /// </summary>
    /// <param name="password">The plain-text password to verify.</param>
    /// <param name="hash">The hashed password to compare against.</param>
    /// <returns><c>true</c> if the password matches the hash; otherwise, <c>false</c>.</returns>
    bool Verify(string password, string hash);
}

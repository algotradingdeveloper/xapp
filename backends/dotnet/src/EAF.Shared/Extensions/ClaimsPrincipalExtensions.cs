using System.Security.Claims;

namespace EAF.Shared.Extensions;

public static class ClaimsPrincipalExtensions
{
    public static Guid? GetUserId(this ClaimsPrincipal principal)
    {
        var value = principal.FindFirst("sub")?.Value ?? principal.FindFirst("userId")?.Value;
        return Guid.TryParse(value, out var id) ? id : null;
    }

    public static Guid GetOrganizationId(this ClaimsPrincipal principal)
    {
        var value = principal.FindFirst("org_id")?.Value;
        return Guid.TryParse(value, out var id) ? id : Guid.Empty;
    }
}

namespace EAF.Shared.Constants;

/// <summary>
/// Defines all granular permission strings used for fine-grained authorization.
/// Permissions follow the pattern "{module}.{action}".
/// </summary>
public static class Permissions
{
    public static class Users
    {
        public const string Read = "users.read";
        public const string Create = "users.create";
        public const string Update = "users.update";
        public const string Delete = "users.delete";
    }

    public static class Organizations
    {
        public const string Read = "organizations.read";
        public const string Create = "organizations.create";
        public const string Update = "organizations.update";
        public const string Delete = "organizations.delete";
    }

    public static class Teams
    {
        public const string Read = "teams.read";
        public const string Create = "teams.create";
        public const string Update = "teams.update";
        public const string Delete = "teams.delete";
    }

    public static class Devices
    {
        public const string Read = "devices.read";
        public const string Create = "devices.create";
        public const string Update = "devices.update";
        public const string Delete = "devices.delete";
    }

    public static class Roles
    {
        public const string Read = "roles.read";
        public const string Create = "roles.create";
        public const string Update = "roles.update";
        public const string Delete = "roles.delete";
    }

    public static class ApiKeys
    {
        public const string Read = "apikeys.read";
        public const string Create = "apikeys.create";
        public const string Update = "apikeys.update";
        public const string Delete = "apikeys.delete";
    }
}

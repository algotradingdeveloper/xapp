using EAF.Api.Middleware;
using EAF.Infrastructure;
using EAF.Modules.ApiKeys;
using EAF.Modules.ApiKeys.Endpoints;
using EAF.Modules.Devices;
using EAF.Modules.Devices.Endpoints;
using EAF.Modules.Identity;
using EAF.Modules.Identity.Endpoints;
using EAF.Modules.Organizations;
using EAF.Modules.Organizations.Endpoints;
using EAF.Modules.Roles;
using EAF.Modules.Roles.Endpoints;
using EAF.Modules.Teams;
using EAF.Modules.Teams.Endpoints;
using EAF.Modules.Users;
using EAF.Modules.Users.Endpoints;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using System.Text;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    builder.Host.UseSerilog((context, services, configuration) => configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .Enrich.WithProperty("Application", "EAF")
        .WriteTo.Console(outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] {SourceContext}: {Message:lj}{NewLine}{Exception}"));

    // Core services
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddOpenApi();
    builder.Services.AddHttpContextAccessor();

    // CORS
    builder.Services.AddCors(options =>
    {
        options.AddDefaultPolicy(policy =>
        {
            policy.WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:3000"])
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        });
    });

    // Authentication
    var jwtSection = builder.Configuration.GetSection("Jwt");
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtSection["Issuer"],
                ValidAudience = jwtSection["Audience"],
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtSection["Secret"] ?? throw new InvalidOperationException("JWT Secret not configured"))),
                ClockSkew = TimeSpan.FromSeconds(30)
            };
        });

    builder.Services.AddAuthorization();

    // FluentValidation
    builder.Services.AddValidatorsFromAssemblyContaining<Program>();

    // Infrastructure (DbContext, providers, auth services)
    builder.Services.AddEafInfrastructure(builder.Configuration);

    // Feature modules (DI registration)
    builder.Services.AddIdentityModule();
    builder.Services.AddOrganizationsModule();
    builder.Services.AddTeamsModule();
    builder.Services.AddUsersModule();
    builder.Services.AddDevicesModule();
    builder.Services.AddRolesModule();
    builder.Services.AddApiKeysModule();

    // Health checks
    builder.Services.AddHealthChecks();

    var app = builder.Build();

    // Middleware pipeline
    app.UseSerilogRequestLogging();

    app.UseMiddleware<ExceptionHandlingMiddleware>();
    app.UseMiddleware<CorrelationIdMiddleware>();
    app.UseMiddleware<RequestLoggingMiddleware>();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
    }

    app.UseCors();
    app.UseAuthentication();
    app.UseAuthorization();

    app.UseMiddleware<TenantResolutionMiddleware>();

    // Map module endpoints (Minimal API grouped routes)
    app.MapAuthEndpoints();
    app.MapOAuthEndpoints();
    app.MapOrganizationEndpoints();
    app.MapUserEndpoints();
    app.MapTeamEndpoints();
    app.MapDeviceEndpoints();
    app.MapRoleEndpoints();
    app.MapApiKeyEndpoints();

    // Health & readiness
    app.MapHealthChecks("/health");
    app.MapGet("/ready", () => Results.Ok(new { Status = "Ready" }));

    Log.Information("Starting EAF API");
    app.Run();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}

// Make Program accessible to integration tests
public partial class Program;

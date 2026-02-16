using System.Net;
using System.Text.Json;
using EAF.Shared.Responses;
using FluentValidation;

namespace EAF.Api.Middleware;

public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (ValidationException ex)
        {
            await HandleValidationExceptionAsync(context, ex);
        }
        catch (UnauthorizedAccessException ex)
        {
            await HandleExceptionAsync(context, HttpStatusCode.Unauthorized, "Unauthorized", ex.Message);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception processing {Method} {Path}", context.Request.Method, context.Request.Path);
            await HandleExceptionAsync(context, HttpStatusCode.InternalServerError, "InternalError", "An unexpected error occurred.");
        }
    }

    private static async Task HandleValidationExceptionAsync(HttpContext context, ValidationException exception)
    {
        var response = new ErrorResponse
        {
            Code = "ValidationFailed",
            Message = "One or more validation errors occurred.",
            Details = exception.Errors.Select(e => new ErrorDetail { Field = e.PropertyName, Message = e.ErrorMessage }).ToList(),
            TraceId = context.TraceIdentifier
        };

        context.Response.StatusCode = (int)HttpStatusCode.UnprocessableEntity;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(response);
    }

    private static async Task HandleExceptionAsync(HttpContext context, HttpStatusCode statusCode, string code, string message)
    {
        var response = new ErrorResponse
        {
            Code = code,
            Message = message,
            Details = null,
            TraceId = context.TraceIdentifier
        };

        context.Response.StatusCode = (int)statusCode;
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(response);
    }
}

using EAF.Core.Results;
using EAF.Shared.Responses;
using Microsoft.AspNetCore.Http;

namespace EAF.Shared.Extensions;

public static class ResultExtensions
{
    public static IResult ToApiResult<T>(this Result<T> result, HttpContext? httpContext = null)
    {
        if (result.IsSuccess)
            return Results.Ok(result.Value);

        return result.Error!.ToApiResult(httpContext);
    }

    public static IResult ToApiResult(this Result result, HttpContext? httpContext = null)
    {
        if (result.IsSuccess)
            return Results.NoContent();

        return result.Error!.ToApiResult(httpContext);
    }

    public static IResult ToCreatedApiResult<T>(this Result<T> result, string uri, HttpContext? httpContext = null)
    {
        if (result.IsSuccess)
            return Results.Created(uri, result.Value);

        return result.Error!.ToApiResult(httpContext);
    }

    public static IResult ToApiResult(this AppError error, HttpContext? httpContext = null)
    {
        var response = new ErrorResponse
        {
            Code = error.Code,
            Message = error.Message,
            TraceId = httpContext?.TraceIdentifier
        };

        return error.Type switch
        {
            ErrorType.NotFound => Results.NotFound(response),
            ErrorType.Conflict => Results.Conflict(response),
            ErrorType.Validation => Results.BadRequest(response),
            ErrorType.Unauthorized => Results.Json(response, statusCode: StatusCodes.Status401Unauthorized),
            ErrorType.Forbidden => Results.Json(response, statusCode: StatusCodes.Status403Forbidden),
            _ => Results.Json(response, statusCode: StatusCodes.Status500InternalServerError)
        };
    }
}

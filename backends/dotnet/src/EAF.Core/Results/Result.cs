namespace EAF.Core.Results;

/// <summary>
/// Represents the outcome of an operation that can either succeed or fail with a structured error.
/// Use this type instead of throwing exceptions for expected failure scenarios.
/// </summary>
public class Result
{
    /// <summary>
    /// Initializes a new instance of the <see cref="Result"/> class.
    /// </summary>
    /// <param name="isSuccess">Whether the operation succeeded.</param>
    /// <param name="error">The error if the operation failed; <c>null</c> if it succeeded.</param>
    /// <exception cref="ArgumentException">
    /// Thrown when <paramref name="isSuccess"/> is <c>true</c> but an error is provided,
    /// or when <paramref name="isSuccess"/> is <c>false</c> but no error is provided.
    /// </exception>
    protected Result(bool isSuccess, AppError? error)
    {
        if (isSuccess && error is not null)
            throw new ArgumentException("A successful result cannot have an error.", nameof(error));

        if (!isSuccess && error is null)
            throw new ArgumentException("A failed result must have an error.", nameof(error));

        IsSuccess = isSuccess;
        Error = error;
    }

    /// <summary>
    /// Gets a value indicating whether the operation succeeded.
    /// </summary>
    public bool IsSuccess { get; }

    /// <summary>
    /// Gets a value indicating whether the operation failed.
    /// </summary>
    public bool IsFailure => !IsSuccess;

    /// <summary>
    /// Gets the error associated with a failed result, or <c>null</c> for a successful result.
    /// </summary>
    public AppError? Error { get; }

    /// <summary>
    /// Creates a successful result.
    /// </summary>
    /// <returns>A new successful <see cref="Result"/>.</returns>
    public static Result Success() => new(true, null);

    /// <summary>
    /// Creates a successful result containing a value.
    /// </summary>
    /// <typeparam name="T">The type of the value.</typeparam>
    /// <param name="value">The value to wrap in the result.</param>
    /// <returns>A new successful <see cref="Result{T}"/> containing the value.</returns>
    public static Result<T> Success<T>(T value) => new(value, true, null);

    /// <summary>
    /// Creates a failed result with the specified error.
    /// </summary>
    /// <param name="error">The error describing the failure.</param>
    /// <returns>A new failed <see cref="Result"/>.</returns>
    public static Result Failure(AppError error) => new(false, error);

    /// <summary>
    /// Creates a failed result with the specified error for a typed result.
    /// </summary>
    /// <typeparam name="T">The type of the value that would have been returned on success.</typeparam>
    /// <param name="error">The error describing the failure.</param>
    /// <returns>A new failed <see cref="Result{T}"/>.</returns>
    public static Result<T> Failure<T>(AppError error) => new(default, false, error);
}

/// <summary>
/// Represents the outcome of an operation that returns a value of type <typeparamref name="T"/>
/// on success, or a structured error on failure.
/// </summary>
/// <typeparam name="T">The type of the value returned on success.</typeparam>
public sealed class Result<T> : Result
{
    private readonly T? _value;

    /// <summary>
    /// Initializes a new instance of the <see cref="Result{T}"/> class.
    /// </summary>
    /// <param name="value">The value if the operation succeeded.</param>
    /// <param name="isSuccess">Whether the operation succeeded.</param>
    /// <param name="error">The error if the operation failed.</param>
    internal Result(T? value, bool isSuccess, AppError? error)
        : base(isSuccess, error)
    {
        _value = value;
    }

    /// <summary>
    /// Gets the value of a successful result.
    /// </summary>
    /// <exception cref="InvalidOperationException">
    /// Thrown when attempting to access the value of a failed result.
    /// </exception>
    public T Value => IsSuccess
        ? _value!
        : throw new InvalidOperationException("Cannot access the value of a failed result.");
}

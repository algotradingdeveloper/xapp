namespace EAF.Core.Jobs;

/// <summary>
/// Provides an abstraction for scheduling background jobs including immediate execution,
/// delayed execution, and recurring schedules.
/// </summary>
public interface IBackgroundJobScheduler
{
    /// <summary>
    /// Enqueues a job for immediate background execution.
    /// </summary>
    /// <typeparam name="T">The type of the job payload or command.</typeparam>
    /// <param name="job">The job payload to execute.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>A unique identifier for the enqueued job.</returns>
    Task<string> EnqueueAsync<T>(T job, CancellationToken ct = default) where T : class;

    /// <summary>
    /// Schedules a job for background execution after a specified delay.
    /// </summary>
    /// <typeparam name="T">The type of the job payload or command.</typeparam>
    /// <param name="job">The job payload to execute.</param>
    /// <param name="delay">The duration to wait before executing the job.</param>
    /// <param name="ct">A cancellation token to observe.</param>
    /// <returns>A unique identifier for the scheduled job.</returns>
    Task<string> ScheduleAsync<T>(T job, TimeSpan delay, CancellationToken ct = default) where T : class;

    /// <summary>
    /// Registers or updates a recurring job that executes on a cron schedule.
    /// </summary>
    /// <typeparam name="T">The type of the job payload or command.</typeparam>
    /// <param name="jobId">A unique identifier for the recurring job. Used for updates and removal.</param>
    /// <param name="job">The job payload to execute on each occurrence.</param>
    /// <param name="cronExpression">A cron expression defining the execution schedule (e.g., "0 0 * * *" for daily at midnight).</param>
    /// <param name="ct">A cancellation token to observe.</param>
    Task RecurringAsync<T>(string jobId, T job, string cronExpression, CancellationToken ct = default) where T : class;
}

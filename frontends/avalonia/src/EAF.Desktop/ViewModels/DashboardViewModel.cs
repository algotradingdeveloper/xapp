using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using EAF.Desktop.Services;

namespace EAF.Desktop.ViewModels;

public partial class DashboardViewModel : ObservableObject
{
    private readonly EafDesktopClient _client;

    /// <summary>
    /// Raised when navigation to Users is requested.
    /// </summary>
    public event EventHandler? NavigateToUsersRequested;

    /// <summary>
    /// Raised when navigation to Organizations is requested.
    /// </summary>
    public event EventHandler? NavigateToOrganizationsRequested;

    /// <summary>
    /// Raised when logout is requested.
    /// </summary>
    public event EventHandler? LogoutRequested;

    [ObservableProperty]
    private string _welcomeMessage = "Welcome";

    [ObservableProperty]
    private bool _isLoading;

    [ObservableProperty]
    private string? _errorMessage;

    [ObservableProperty]
    private long _userCount;

    [ObservableProperty]
    private long _organizationCount;

    [ObservableProperty]
    private long _teamCount;

    [ObservableProperty]
    private long _deviceCount;

    public DashboardViewModel(EafDesktopClient client)
    {
        _client = client;

        if (client.CurrentUser is not null)
        {
            WelcomeMessage = $"Welcome, {client.CurrentUser.FirstName} {client.CurrentUser.LastName}";
        }
    }

    [RelayCommand]
    private async Task LoadStatsAsync()
    {
        IsLoading = true;
        ErrorMessage = null;

        try
        {
            // Fetch first page of each resource to get total counts.
            // Using pageSize=1 to minimize data transfer since we only need the total count.
            var usersTask = _client.Api.ListUsersAsync(
                _client.CurrentUser?.OrganizationId ?? Guid.Empty, page: 1, pageSize: 1);
            var orgsTask = _client.Api.ListOrganizationsAsync(page: 1, pageSize: 1);
            var teamsTask = _client.Api.ListTeamsAsync(page: 1, pageSize: 1);
            var devicesTask = _client.Api.ListDevicesAsync(page: 1, pageSize: 1);

            await Task.WhenAll(usersTask, orgsTask, teamsTask, devicesTask);

            UserCount = usersTask.Result.TotalCount;
            OrganizationCount = orgsTask.Result.TotalCount;
            TeamCount = teamsTask.Result.TotalCount;
            DeviceCount = devicesTask.Result.TotalCount;
        }
        catch (Exception ex)
        {
            ErrorMessage = $"Failed to load dashboard stats: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    [RelayCommand]
    private void GoToUsers()
    {
        NavigateToUsersRequested?.Invoke(this, EventArgs.Empty);
    }

    [RelayCommand]
    private void GoToOrganizations()
    {
        NavigateToOrganizationsRequested?.Invoke(this, EventArgs.Empty);
    }

    [RelayCommand]
    private void Logout()
    {
        LogoutRequested?.Invoke(this, EventArgs.Empty);
    }
}

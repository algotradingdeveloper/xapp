using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using EAF.Desktop.Services;

namespace EAF.Desktop.ViewModels;

public partial class MainWindowViewModel : ObservableObject, IDisposable
{
    [ObservableProperty]
    private object? _currentView;

    [ObservableProperty]
    private bool _isAuthenticated;

    [ObservableProperty]
    private string _statusMessage = "Not connected";

    private readonly LoginViewModel _loginViewModel;
    private EafDesktopClient? _client;

    public MainWindowViewModel()
    {
        _loginViewModel = new LoginViewModel();
        _loginViewModel.LoginSucceeded += OnLoginSucceeded;
        CurrentView = _loginViewModel;
    }

    private void OnLoginSucceeded(object? sender, EafDesktopClient client)
    {
        _client = client;
        IsAuthenticated = true;

        var userName = client.CurrentUser is not null
            ? $"{client.CurrentUser.FirstName} {client.CurrentUser.LastName}"
            : "User";

        StatusMessage = $"Connected as {userName}";
        NavigateToDashboard();
    }

    [RelayCommand]
    private async Task LogoutAsync()
    {
        if (_client is not null)
        {
            try
            {
                await _client.LogoutAsync();
            }
            catch
            {
                // Best-effort logout; proceed to clear state regardless.
            }

            _client.Dispose();
            _client = null;
        }

        IsAuthenticated = false;
        StatusMessage = "Not connected";
        _loginViewModel.Reset();
        CurrentView = _loginViewModel;
    }

    [RelayCommand]
    private void NavigateToDashboard()
    {
        if (_client is null) return;

        var dashboard = new DashboardViewModel(_client);
        dashboard.NavigateToUsersRequested += (_, _) => NavigateToUsers();
        dashboard.NavigateToOrganizationsRequested += (_, _) => NavigateToOrganizations();
        dashboard.LogoutRequested += async (_, _) => await LogoutAsync();

        CurrentView = dashboard;
        StatusMessage = "Dashboard";

        // Trigger stats loading after navigation
        dashboard.LoadStatsCommand.Execute(null);
    }

    [RelayCommand]
    private void NavigateToUsers()
    {
        if (_client is null) return;

        var users = new UsersViewModel(_client);
        users.BackRequested += (_, _) => NavigateToDashboard();

        CurrentView = users;
        StatusMessage = "Users";

        // Trigger initial load after navigation
        users.LoadUsersCommand.Execute(null);
    }

    [RelayCommand]
    private void NavigateToOrganizations()
    {
        if (_client is null) return;

        var orgs = new OrganizationsViewModel(_client);
        orgs.BackRequested += (_, _) => NavigateToDashboard();

        CurrentView = orgs;
        StatusMessage = "Organizations";

        // Trigger initial load after navigation
        orgs.LoadOrganizationsCommand.Execute(null);
    }

    public void Dispose()
    {
        _client?.Dispose();
        GC.SuppressFinalize(this);
    }
}

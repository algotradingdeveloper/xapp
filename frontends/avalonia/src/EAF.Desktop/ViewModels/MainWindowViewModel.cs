using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace EAF.Desktop.ViewModels;

public partial class MainWindowViewModel : ObservableObject
{
    [ObservableProperty]
    private object? _currentView;

    [ObservableProperty]
    private bool _isAuthenticated;

    [ObservableProperty]
    private string _statusMessage = "Not connected";

    private readonly LoginViewModel _loginViewModel;

    public MainWindowViewModel()
    {
        _loginViewModel = new LoginViewModel();
        _loginViewModel.LoginSucceeded += OnLoginSucceeded;
        CurrentView = _loginViewModel;
    }

    private void OnLoginSucceeded(object? sender, EventArgs e)
    {
        IsAuthenticated = true;
        StatusMessage = "Connected";
        // Navigate to dashboard view after login
        CurrentView = null; // Placeholder for dashboard
    }

    [RelayCommand]
    private void Logout()
    {
        IsAuthenticated = false;
        StatusMessage = "Not connected";
        CurrentView = _loginViewModel;
    }

    [RelayCommand]
    private void NavigateToDashboard()
    {
        // Placeholder for dashboard navigation
        StatusMessage = "Dashboard";
    }

    [RelayCommand]
    private void NavigateToUsers()
    {
        // Placeholder for users navigation
        StatusMessage = "Users";
    }

    [RelayCommand]
    private void NavigateToOrganizations()
    {
        // Placeholder for organizations navigation
        StatusMessage = "Organizations";
    }
}

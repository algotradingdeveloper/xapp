using System.ComponentModel.DataAnnotations;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;

namespace EAF.Desktop.ViewModels;

public partial class LoginViewModel : ObservableValidator
{
    public event EventHandler? LoginSucceeded;

    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(LoginCommand))]
    [Required(ErrorMessage = "Email is required")]
    [EmailAddress(ErrorMessage = "Invalid email address")]
    private string _email = string.Empty;

    [ObservableProperty]
    [NotifyCanExecuteChangedFor(nameof(LoginCommand))]
    [Required(ErrorMessage = "Password is required")]
    private string _password = string.Empty;

    [ObservableProperty]
    private string? _errorMessage;

    [ObservableProperty]
    private bool _isLoading;

    [ObservableProperty]
    private string _apiBaseUrl = "http://localhost:5000";

    private bool CanLogin => !string.IsNullOrWhiteSpace(Email)
                             && !string.IsNullOrWhiteSpace(Password)
                             && !IsLoading;

    [RelayCommand(CanExecute = nameof(CanLogin))]
    private async Task LoginAsync()
    {
        ValidateAllProperties();
        if (HasErrors)
        {
            return;
        }

        IsLoading = true;
        ErrorMessage = null;

        try
        {
            // TODO: Call EAF.ApiClient to authenticate
            // For now, simulate a network call
            await Task.Delay(1000);

            // Simulate successful login
            LoginSucceeded?.Invoke(this, EventArgs.Empty);
        }
        catch (HttpRequestException ex)
        {
            ErrorMessage = $"Connection failed: {ex.Message}";
        }
        catch (Exception ex)
        {
            ErrorMessage = $"Login failed: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }
}

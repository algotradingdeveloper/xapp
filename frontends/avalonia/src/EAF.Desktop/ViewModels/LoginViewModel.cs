using System.ComponentModel.DataAnnotations;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using EAF.ApiClient;
using EAF.Desktop.Services;

namespace EAF.Desktop.ViewModels;

public partial class LoginViewModel : ObservableValidator
{
    /// <summary>
    /// Raised when login succeeds, passing the authenticated desktop client.
    /// </summary>
    public event EventHandler<EafDesktopClient>? LoginSucceeded;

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
    [NotifyCanExecuteChangedFor(nameof(LoginCommand))]
    private string _apiBaseUrl = "http://localhost:5000";

    private bool CanLogin => !string.IsNullOrWhiteSpace(Email)
                             && !string.IsNullOrWhiteSpace(Password)
                             && !string.IsNullOrWhiteSpace(ApiBaseUrl)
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

        EafDesktopClient? client = null;
        try
        {
            client = new EafDesktopClient(ApiBaseUrl);
            var response = await client.LoginAsync(Email, Password);

            if (response.MfaRequired)
            {
                client.Dispose();
                ErrorMessage = "MFA is required. MFA support is not yet implemented in the desktop client.";
                return;
            }

            LoginSucceeded?.Invoke(this, client);
        }
        catch (EafApiException ex)
        {
            client?.Dispose();
            ErrorMessage = ex.ErrorCode is not null
                ? $"Login failed: {ex.Message} ({ex.ErrorCode})"
                : $"Login failed: {ex.Message}";
        }
        catch (HttpRequestException ex)
        {
            client?.Dispose();
            ErrorMessage = $"Connection failed: {ex.Message}";
        }
        catch (Exception ex)
        {
            client?.Dispose();
            ErrorMessage = $"Unexpected error: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    /// <summary>
    /// Resets the form fields and error state, preparing for a new login attempt.
    /// </summary>
    public void Reset()
    {
        Password = string.Empty;
        ErrorMessage = null;
    }
}

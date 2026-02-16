using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using EAF.Desktop.Services;
using EAF.Shared.DTOs;

namespace EAF.Desktop.ViewModels;

public partial class UsersViewModel : ObservableObject
{
    private readonly EafDesktopClient _client;
    private const int PageSize = 20;

    /// <summary>
    /// Raised when the user requests to navigate back to the dashboard.
    /// </summary>
    public event EventHandler? BackRequested;

    [ObservableProperty]
    private bool _isLoading;

    [ObservableProperty]
    private string? _errorMessage;

    [ObservableProperty]
    private string _searchQuery = string.Empty;

    [ObservableProperty]
    private int _currentPage = 1;

    [ObservableProperty]
    private int _totalPages;

    [ObservableProperty]
    private long _totalCount;

    [ObservableProperty]
    private bool _hasNextPage;

    [ObservableProperty]
    private bool _hasPreviousPage;

    public ObservableCollection<UserDto> Users { get; } = new();

    public UsersViewModel(EafDesktopClient client)
    {
        _client = client;
    }

    [RelayCommand]
    private async Task LoadUsersAsync()
    {
        IsLoading = true;
        ErrorMessage = null;

        try
        {
            var orgId = _client.CurrentUser?.OrganizationId ?? Guid.Empty;
            var search = string.IsNullOrWhiteSpace(SearchQuery) ? null : SearchQuery.Trim();
            var response = await _client.Api.ListUsersAsync(
                orgId, CurrentPage, PageSize, search);

            Users.Clear();
            foreach (var user in response.Items)
            {
                Users.Add(user);
            }

            TotalPages = response.TotalPages;
            TotalCount = response.TotalCount;
            HasNextPage = response.HasNextPage;
            HasPreviousPage = response.HasPreviousPage;
        }
        catch (Exception ex)
        {
            ErrorMessage = $"Failed to load users: {ex.Message}";
        }
        finally
        {
            IsLoading = false;
        }
    }

    [RelayCommand]
    private async Task SearchAsync()
    {
        CurrentPage = 1;
        await LoadUsersAsync();
    }

    [RelayCommand]
    private async Task NextPageAsync()
    {
        if (!HasNextPage) return;
        CurrentPage++;
        await LoadUsersAsync();
    }

    [RelayCommand]
    private async Task PreviousPageAsync()
    {
        if (!HasPreviousPage) return;
        CurrentPage--;
        await LoadUsersAsync();
    }

    [RelayCommand]
    private void GoBack()
    {
        BackRequested?.Invoke(this, EventArgs.Empty);
    }
}

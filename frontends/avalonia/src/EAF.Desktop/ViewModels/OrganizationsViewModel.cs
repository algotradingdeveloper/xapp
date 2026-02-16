using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using CommunityToolkit.Mvvm.Input;
using EAF.Desktop.Services;
using EAF.Shared.DTOs;

namespace EAF.Desktop.ViewModels;

public partial class OrganizationsViewModel : ObservableObject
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

    public ObservableCollection<OrganizationDto> Organizations { get; } = new();

    public OrganizationsViewModel(EafDesktopClient client)
    {
        _client = client;
    }

    [RelayCommand]
    private async Task LoadOrganizationsAsync()
    {
        IsLoading = true;
        ErrorMessage = null;

        try
        {
            var search = string.IsNullOrWhiteSpace(SearchQuery) ? null : SearchQuery.Trim();
            var response = await _client.Api.ListOrganizationsAsync(
                CurrentPage, PageSize, search);

            Organizations.Clear();
            foreach (var org in response.Items)
            {
                Organizations.Add(org);
            }

            TotalPages = response.TotalPages;
            TotalCount = response.TotalCount;
            HasNextPage = response.HasNextPage;
            HasPreviousPage = response.HasPreviousPage;
        }
        catch (Exception ex)
        {
            ErrorMessage = $"Failed to load organizations: {ex.Message}";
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
        await LoadOrganizationsAsync();
    }

    [RelayCommand]
    private async Task NextPageAsync()
    {
        if (!HasNextPage) return;
        CurrentPage++;
        await LoadOrganizationsAsync();
    }

    [RelayCommand]
    private async Task PreviousPageAsync()
    {
        if (!HasPreviousPage) return;
        CurrentPage--;
        await LoadOrganizationsAsync();
    }

    [RelayCommand]
    private void GoBack()
    {
        BackRequested?.Invoke(this, EventArgs.Empty);
    }
}

use serde::{Deserialize, Serialize};

/// Query-string parameters for paginated list endpoints.
#[derive(Debug, Deserialize)]
pub struct PagedRequest {
    /// Page number (1-based). Defaults to 1.
    #[serde(default = "default_page")]
    pub page: i64,

    /// Items per page. Defaults to 20, max 100.
    #[serde(default = "default_page_size")]
    pub page_size: i64,

    /// Property name to sort by.
    pub sort_by: Option<String>,

    /// Sort direction: "asc" or "desc". Defaults to "asc".
    #[serde(default = "default_sort_direction")]
    pub sort_direction: String,

    /// Free-text search filter.
    pub search: Option<String>,
}

fn default_page() -> i64 {
    1
}

fn default_page_size() -> i64 {
    20
}

fn default_sort_direction() -> String {
    "asc".into()
}

impl PagedRequest {
    /// Clamp page and page_size to valid ranges and return SQL offset.
    pub fn offset(&self) -> i64 {
        let page = self.page.max(1);
        let size = self.page_size.clamp(1, 100);
        (page - 1) * size
    }

    /// Return clamped page size.
    pub fn limit(&self) -> i64 {
        self.page_size.clamp(1, 100)
    }
}

/// Generic paginated response wrapper.
#[derive(Debug, Serialize)]
pub struct PagedResponse<T: Serialize> {
    pub items: Vec<T>,
    pub page: i64,
    pub page_size: i64,
    pub total_count: i64,
    pub total_pages: i64,
    pub has_next_page: bool,
    pub has_previous_page: bool,
}

impl<T: Serialize> PagedResponse<T> {
    /// Build a paged response from items, current page, page size, and total count.
    pub fn new(items: Vec<T>, page: i64, page_size: i64, total_count: i64) -> Self {
        let page = page.max(1);
        let page_size = page_size.clamp(1, 100);
        let total_pages = if page_size > 0 {
            (total_count as f64 / page_size as f64).ceil() as i64
        } else {
            0
        };

        Self {
            items,
            page,
            page_size,
            total_count,
            total_pages,
            has_next_page: page < total_pages,
            has_previous_page: page > 1,
        }
    }
}

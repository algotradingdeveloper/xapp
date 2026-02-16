import { useState, useCallback, useMemo } from "react";

export type SortDirection = "asc" | "desc";

export interface UsePaginationOptions {
  /** Initial page number (default: 1) */
  initialPage?: number;
  /** Initial page size (default: 10) */
  initialPageSize?: number;
  /** Initial sort field */
  initialSort?: string;
  /** Initial sort direction (default: "asc") */
  initialSortDirection?: SortDirection;
  /** Initial search term */
  initialSearch?: string;
}

export interface UsePaginationReturn {
  /** Current page (1-indexed) */
  page: number;
  /** Number of items per page */
  pageSize: number;
  /** Current sort field */
  sort: string;
  /** Current sort direction */
  sortDirection: SortDirection;
  /** Current search term */
  search: string;
  /** Total number of pages (computed from totalItems / pageSize) */
  totalPages: number;
  /** Set the current page */
  setPage: (page: number) => void;
  /** Set the page size (resets to page 1) */
  setPageSize: (pageSize: number) => void;
  /** Set the sort field and optionally toggle direction */
  setSort: (field: string) => void;
  /** Set the sort direction explicitly */
  setSortDirection: (direction: SortDirection) => void;
  /** Set the search term (resets to page 1) */
  setSearch: (search: string) => void;
  /** Set the total number of items (used to compute totalPages) */
  setTotalItems: (total: number) => void;
  /** Total number of items */
  totalItems: number;
  /** Offset for skip-based pagination (0-indexed) */
  offset: number;
}

/**
 * Hook for managing pagination, sorting, and search state.
 * Manages page, pageSize, sort, sortDirection, and search as local state.
 */
export function usePagination(options: UsePaginationOptions = {}): UsePaginationReturn {
  const {
    initialPage = 1,
    initialPageSize = 10,
    initialSort = "",
    initialSortDirection = "asc",
    initialSearch = "",
  } = options;

  const [page, setPageRaw] = useState(initialPage);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);
  const [sort, setSortRaw] = useState(initialSort);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialSortDirection);
  const [search, setSearchRaw] = useState(initialSearch);
  const [totalItems, setTotalItems] = useState(0);

  const totalPages = useMemo(
    () => (pageSize > 0 ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1),
    [totalItems, pageSize]
  );

  const offset = useMemo(() => (page - 1) * pageSize, [page, pageSize]);

  const setPage = useCallback(
    (newPage: number) => {
      setPageRaw(Math.max(1, newPage));
    },
    []
  );

  const setPageSize = useCallback(
    (newPageSize: number) => {
      setPageSizeRaw(Math.max(1, newPageSize));
      setPageRaw(1);
    },
    []
  );

  const setSort = useCallback(
    (field: string) => {
      setSortRaw((prevSort) => {
        if (prevSort === field) {
          setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
          setSortDirection("asc");
        }
        return field;
      });
      setPageRaw(1);
    },
    []
  );

  const setSearch = useCallback(
    (newSearch: string) => {
      setSearchRaw(newSearch);
      setPageRaw(1);
    },
    []
  );

  return {
    page,
    pageSize,
    sort,
    sortDirection,
    search,
    totalPages,
    setPage,
    setPageSize,
    setSort,
    setSortDirection,
    setSearch,
    setTotalItems,
    totalItems,
    offset,
  };
}

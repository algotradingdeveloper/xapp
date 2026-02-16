"""Pagination schemas and query helpers."""

from __future__ import annotations

import math
from enum import StrEnum
from typing import Any, Generic, Sequence, TypeVar

from pydantic import BaseModel, Field
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")


class SortDirection(StrEnum):
    """Sort direction for paginated queries."""

    ASC = "asc"
    DESC = "desc"


class PagedRequest(BaseModel):
    """Query parameters for paginated list endpoints."""

    page: int = Field(default=1, ge=1, description="Page number (1-based)")
    page_size: int = Field(default=20, ge=1, le=100, description="Items per page")
    sort_by: str | None = Field(default=None, description="Column name to sort by")
    sort_direction: SortDirection = Field(default=SortDirection.ASC, description="Sort direction")
    search: str | None = Field(default=None, description="Free-text search filter")


class PagedResponse(BaseModel, Generic[T]):
    """Paginated response wrapper for list endpoints."""

    items: list[T]
    page: int
    page_size: int
    total_count: int
    total_pages: int
    has_next_page: bool
    has_previous_page: bool

    @classmethod
    def create(cls, items: Sequence[T], page: int, page_size: int, total_count: int) -> PagedResponse[T]:
        """Build a PagedResponse from a list of items and pagination metadata."""
        total_pages = math.ceil(total_count / page_size) if page_size > 0 else 0
        return cls(
            items=list(items),
            page=page,
            page_size=page_size,
            total_count=total_count,
            total_pages=total_pages,
            has_next_page=page < total_pages,
            has_previous_page=page > 1,
        )


async def apply_pagination(
    session: AsyncSession,
    stmt: Select[Any],
    page: int,
    page_size: int,
) -> tuple[Sequence[Any], int]:
    """Apply OFFSET/LIMIT pagination to a SQLAlchemy Select statement.

    Returns ``(rows, total_count)``.
    """
    # Count total matching rows (without offset/limit).
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_result = await session.execute(count_stmt)
    total_count: int = total_result.scalar_one()

    # Fetch the current page.
    offset = (page - 1) * page_size
    paginated = stmt.offset(offset).limit(page_size)
    result = await session.execute(paginated)
    rows = result.scalars().all()

    return rows, total_count

"""Pydantic request/response schemas for the devices module."""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class CreateDeviceRequest(BaseModel):
    """Request to register a new device."""

    name: str = Field(min_length=1, max_length=200)
    device_type: str = Field(max_length=100)
    platform: str = Field(max_length=100)
    device_identifier: str = Field(max_length=500)
    metadata: dict[str, Any] | None = None


class UpdateDeviceRequest(BaseModel):
    """Request to update an existing device."""

    name: str | None = Field(default=None, min_length=1, max_length=200)
    metadata: dict[str, Any] | None = None


class DeviceResponse(BaseModel):
    """Device response DTO."""

    model_config = {"from_attributes": True}

    id: UUID
    organization_id: UUID
    user_id: UUID | None = None
    name: str
    device_type: str
    platform: str
    device_identifier: str
    is_trusted: bool
    last_seen_at: datetime | None = None
    metadata: dict[str, Any] | None = None
    created_at: datetime
    updated_at: datetime | None = None

    @model_validator(mode="before")
    @classmethod
    def parse_metadata_json(cls, data: Any) -> Any:
        """Deserialize metadata_json from the ORM model into a dict."""
        if hasattr(data, "metadata_json") and data.metadata_json:
            try:
                # Set the metadata field from the raw JSON column
                object.__setattr__(data, "_metadata_parsed", json.loads(data.metadata_json))
            except (json.JSONDecodeError, TypeError):
                pass
        return data

    @model_validator(mode="after")
    def set_metadata_from_json(self) -> "DeviceResponse":
        """Copy the parsed metadata into the response field if not already set."""
        if self.metadata is None:
            parsed = getattr(self, "_metadata_parsed", None)
            if parsed:
                self.metadata = parsed
        return self

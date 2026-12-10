"""Validated runtime settings; no credentials or durable storage are used."""

from pydantic import Field, HttpUrl
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="METADATA_",
        env_file=".env",
        extra="ignore",
    )

    max_upload_bytes: int = Field(default=25 * 1024 * 1024, gt=0, le=25 * 1024 * 1024)
    geocoding_enabled: bool = False
    nominatim_url: HttpUrl = "https://nominatim.openstreetmap.org/reverse"
    geocoding_timeout_seconds: float = Field(default=5.0, gt=0, le=30)
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]


settings = Settings()

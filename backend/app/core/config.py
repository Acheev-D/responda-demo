"""RESPONDA Backend — application configuration via environment variables."""

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Application
    app_env: str = "development"
    secret_key: str = "CHANGE-ME-dev-secret-key-at-least-32-chars-long"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 480

    # Server
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    frontend_url: str = "http://localhost:5173"

    # Database
    database_url: str = "sqlite:///./responda.db"

    # Storage
    upload_dir: str = "./uploads"

    # AI
    torchxrayvision_weights_dir: Optional[str] = None

    # Emergency
    emergency_number: str = "112"
    emergency_country: str = "India"

    # Logging
    log_level: str = "INFO"

    @model_validator(mode="after")
    def validate_production_secret(self) -> "Settings":
        """Fail fast in production if SECRET_KEY is missing, default, or too short."""
        if self.app_env.lower() == "production":
            sk = (self.secret_key or "").strip()
            if not sk or len(sk) < 32 or sk.lower().startswith("change-me"):
                raise ValueError(
                    "SECRET_KEY must be set to a secure random string (>= 32 chars) in production mode."
                )
        return self


settings = Settings()

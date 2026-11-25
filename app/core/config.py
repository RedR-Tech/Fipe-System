from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "FIPE System API"
    APP_ENV: str = "development"
    APP_DEBUG: bool = False
    FIPE_API_URL: str = "https://parallelum.com.br/fipe/api/v2"
    FIPE_API_TIMEOUT: float = 15.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
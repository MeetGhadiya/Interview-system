"""
Centralized application configuration, loaded from environment variables (.env).

All configuration values are defined here so the rest of the application
imports `settings` instead of reading environment variables directly.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )

    # ==========================================================
    # Gemini Configuration
    # ==========================================================
    gemini_api_key: str = ""
    gemini_chat_model: str = "gemini-2.5-flash"
    gemini_embedding_model: str = "models/text-embedding-004"

    # ==========================================================
    # Database & Storage
    # ==========================================================
    database_url: str = "sqlite:///./data/interview.db"
    chroma_persist_dir: str = "./data/chroma_db"
    knowledge_base_dir: str = "./data/knowledge_base"

    # ==========================================================
    # Interview Settings
    # ==========================================================
    max_questions_per_interview: int = 6
    retrieval_top_k: int = 4

    # ==========================================================
    # Frontend URL (used for CORS)
    #
    # Local Development:
    # FRONTEND_ORIGIN=http://localhost:5173
    #
    # Production:
    # FRONTEND_ORIGIN=https://your-frontend.vercel.app
    # ==========================================================
    frontend_origin: str = "https://interview-system-ruby.vercel.app"


settings = Settings()


# ==========================================================
# Supported Interview Roles
# ==========================================================
ROLES = {
    "ai-ml-engineer": "AI/ML Engineer",
    "backend-engineer": "Backend Engineer",
    "data-scientist": "Data Scientist",
}
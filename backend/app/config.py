"""
Centralized application configuration, loaded from environment variables (.env).
Keeping all tunables here means every other module imports `settings` instead
of reading os.environ directly - a single source of truth for config.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Gemini
    gemini_api_key: str = ""
    gemini_chat_model: str = "gemini-1.5-flash"
    gemini_embedding_model: str = "models/text-embedding-004"

    # Storage
    database_url: str = "sqlite:///./data/interview.db"
    chroma_persist_dir: str = "./data/chroma_db"
    knowledge_base_dir: str = "./data/knowledge_base"

    # Interview behavior
    max_questions_per_interview: int = 6
    retrieval_top_k: int = 4

    # CORS
    frontend_origin: str = "http://localhost:5173"


settings = Settings()

# Roles supported out of the box. Each maps to a subfolder under
# knowledge_base_dir (backend/data/knowledge_base/<slug>/*.pdf|*.txt) that
# holds the source documents for that role's RAG collection.
ROLES = {
    "ai-ml-engineer": "AI/ML Engineer",
    "backend-engineer": "Backend Engineer",
    "data-scientist": "Data Scientist",
}

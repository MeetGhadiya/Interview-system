"""
SQLAlchemy engine/session setup. SQLite is used for zero-config persistence;
swapping DATABASE_URL to Postgres in .env is enough to move to a real DB
since no SQLite-specific features are used in the models.
"""
import os
from sqlalchemy import text
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings

os.makedirs("./data", exist_ok=True)

connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_sqlite_schema() -> None:
    if not settings.database_url.startswith("sqlite"):
        return
    with engine.begin() as connection:
        try:
            connection.execute(text("ALTER TABLE questions ADD COLUMN generation_metadata_json TEXT"))
        except Exception:
            # Existing databases may already have the column, or may be empty
            # and not yet contain the table. Either way, startup should continue.
            pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

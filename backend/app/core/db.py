"""RESPONDA Database initialization and session management."""

from sqlmodel import SQLModel, Session, create_engine
from typing import Generator
from app.core.config import settings

# SQLite configuration: connect_args required for SQLite thread handling
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}

engine = create_engine(
    settings.database_url,
    echo=False,
    connect_args=connect_args,
)


def init_db() -> None:
    """Create all tables in the database."""
    # Import all models so SQLModel metadata detects them
    import app.models  # noqa: F401
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    """FastAPI dependency for database session."""
    with Session(engine) as session:
        yield session

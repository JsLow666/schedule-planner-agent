from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.config import settings


engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    from app.models import user, meeting  # noqa: F401
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Migrate: add real_user_id column if it doesn't exist (for existing DBs)
        await conn.run_sync(_migrate_add_columns)


def _migrate_add_columns(conn):
    """Add new columns to existing tables without dropping data."""
    import sqlite3
    db_path = str(conn.engine.url).replace("sqlite+aiosqlite:///", "").replace("sqlite:///", "")
    # Resolve relative path
    import os
    if db_path.startswith("./"):
        db_path = os.path.join(os.getcwd(), db_path[2:])
    try:
        raw = sqlite3.connect(db_path)
        cursor = raw.cursor()
        # Check if real_user_id column exists
        cursor.execute("PRAGMA table_info(meeting_participants)")
        cols = [row[1] for row in cursor.fetchall()]
        if "real_user_id" not in cols:
            cursor.execute(
                "ALTER TABLE meeting_participants ADD COLUMN real_user_id VARCHAR REFERENCES users(id)"
            )
            raw.commit()
        raw.close()
    except Exception:
        pass

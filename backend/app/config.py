from pydantic_settings import BaseSettings
from typing import List
import os
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    APP_NAME: str = "Schedule Planner Agent"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True

    SECRET_KEY: str = "your-super-secret-key-change-in-production-32chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    DATABASE_URL: str = "sqlite+aiosqlite:///./schedule_planner.db"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/auth/google/callback"
    GOOGLE_API_KEY: str = ""

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    FRONTEND_URL: str = "http://localhost:5173"
    WS_HEARTBEAT_INTERVAL: int = 30

    class Config:
        env_file = ".env"
        extra = "allow"


settings = Settings()

# Role weight system
ROLE_WEIGHTS = {
    "client": 100,
    "ceo": 95,
    "manager": 80,
    "lead": 60,
    "senior": 40,
    "employee": 20,
    "intern": 10,
}

RESCHEDULE_THRESHOLD = 70  # Weight >= this triggers reschedule

# Mock team members for demo
MOCK_TEAM_MEMBERS = [
    {
        "id": "mock-1",
        "name": "Sarah Chen",
        "email": "sarah.chen@company.com",
        "role": "manager",
        "weight": 80,
        "avatar": "SC",
        "color": "#6366f1",
    },
    {
        "id": "mock-2",
        "name": "David Lim",
        "email": "david.lim@company.com",
        "role": "senior",
        "weight": 40,
        "avatar": "DL",
        "color": "#10b981",
    },
    {
        "id": "mock-3",
        "name": "Emily Wong",
        "email": "emily.wong@company.com",
        "role": "employee",
        "weight": 20,
        "avatar": "EW",
        "color": "#f59e0b",
    },
    {
        "id": "mock-4",
        "name": "Michael Tan",
        "email": "michael.tan@company.com",
        "role": "intern",
        "weight": 10,
        "avatar": "MT",
        "color": "#ef4444",
    },
    {
        "id": "mock-5",
        "name": "TechCo Client",
        "email": "contact@techco.com",
        "role": "client",
        "weight": 100,
        "avatar": "TC",
        "color": "#8b5cf6",
    },
]

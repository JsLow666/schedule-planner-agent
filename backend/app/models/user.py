from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, Enum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.database import Base


class UserRole(str, enum.Enum):
    CLIENT = "client"
    CEO = "ceo"
    MANAGER = "manager"
    LEAD = "lead"
    SENIOR = "senior"
    EMPLOYEE = "employee"
    INTERN = "intern"


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    picture = Column(String, nullable=True)
    role = Column(String, default=UserRole.EMPLOYEE)
    is_active = Column(Boolean, default=True)
    is_mock = Column(Boolean, default=False)

    # Google OAuth tokens
    google_access_token = Column(Text, nullable=True)
    google_refresh_token = Column(Text, nullable=True)
    google_token_expiry = Column(DateTime, nullable=True)

    # Google Calendar
    google_calendar_id = Column(String, nullable=True, default="primary")

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    organized_meetings = relationship(
        "Meeting", back_populates="organizer", foreign_keys="Meeting.organizer_id"
    )
    meeting_participants = relationship("MeetingParticipant", back_populates="user", foreign_keys="MeetingParticipant.real_user_id")
    schedule_blocks = relationship("ScheduleBlock", back_populates="user")

    @property
    def weight(self):
        from app.config import ROLE_WEIGHTS
        return ROLE_WEIGHTS.get(self.role, 20)

    def __repr__(self):
        return f"<User {self.email} ({self.role})>"

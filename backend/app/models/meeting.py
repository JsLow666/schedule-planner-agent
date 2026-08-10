from sqlalchemy import (
    Column, String, Integer, Boolean, DateTime, Text, ForeignKey, JSON, Enum
)
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.database import Base


class MeetingStatus(str, enum.Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    COMPLETED = "completed"
    RESCHEDULED = "rescheduled"


class ParticipantStatus(str, enum.Enum):
    INVITED = "invited"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    TENTATIVE = "tentative"
    ABSENT = "absent"


class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default=MeetingStatus.DRAFT)

    start_time = Column(DateTime, nullable=True)
    end_time = Column(DateTime, nullable=True)
    duration_minutes = Column(Integer, default=60)
    timezone = Column(String, default="Asia/Singapore")

    organizer_id = Column(String, ForeignKey("users.id"), nullable=False)
    google_event_id = Column(String, nullable=True)
    meet_link = Column(String, nullable=True)

    # AI scheduling data
    ai_suggestion = Column(Text, nullable=True)          # Gemini's reasoning
    ai_alternatives = Column(JSON, nullable=True)         # Alternative time slots
    reschedule_reason = Column(Text, nullable=True)
    reschedule_count = Column(Integer, default=0)

    # Meeting settings
    is_recurring = Column(Boolean, default=False)
    recurrence_rule = Column(String, nullable=True)
    no_meeting_zone = Column(Boolean, default=False)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    organizer = relationship("User", back_populates="organized_meetings", foreign_keys=[organizer_id])
    participants = relationship("MeetingParticipant", back_populates="meeting", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Meeting '{self.title}' {self.status}>"


class MeetingParticipant(Base):
    __tablename__ = "meeting_participants"

    id = Column(String, primary_key=True, index=True)
    meeting_id = Column(String, ForeignKey("meetings.id"), nullable=False)
    # real_user_id links to users table (NULL for mock participants)
    real_user_id = Column(String, ForeignKey("users.id"), nullable=True)
    user_id = Column(String, nullable=False)  # always set, can be mock id
    email = Column(String, nullable=False)
    name = Column(String, nullable=False)
    role = Column(String, default="employee")
    status = Column(String, default=ParticipantStatus.INVITED)
    is_mock = Column(Boolean, default=False)
    weight = Column(Integer, default=20)

    # Response
    response_message = Column(Text, nullable=True)
    responded_at = Column(DateTime, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    meeting = relationship("Meeting", back_populates="participants")
    user = relationship("User", back_populates="meeting_participants", foreign_keys=[real_user_id])

    def __repr__(self):
        return f"<Participant {self.email} - {self.status}>"


class ScheduleBlock(Base):
    __tablename__ = "schedule_blocks"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)

    title = Column(String, nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    block_type = Column(String, default="busy")  # busy, available, tentative, no_meeting
    source = Column(String, default="manual")     # manual, google_calendar, mock
    google_event_id = Column(String, nullable=True)
    color = Column(String, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="schedule_blocks")

    def __repr__(self):
        return f"<Block '{self.title}' {self.start_time}>"


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String, default="info")  # info, success, warning, error, meeting
    is_read = Column(Boolean, default=False)
    meeting_id = Column(String, nullable=True)
    action_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

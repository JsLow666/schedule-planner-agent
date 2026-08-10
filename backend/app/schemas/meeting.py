from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import datetime


class ParticipantIn(BaseModel):
    user_id: str
    email: str
    name: str
    role: str = "employee"
    is_mock: bool = False


class ParticipantOut(BaseModel):
    id: str
    user_id: str
    email: str
    name: str
    role: str
    status: str
    is_mock: bool
    weight: int
    responded_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class MeetingCreate(BaseModel):
    title: str
    description: Optional[str] = None
    duration_minutes: int = 60
    timezone: str = "Asia/Singapore"
    participants: List[ParticipantIn] = []
    preferred_date_range_start: Optional[datetime] = None
    preferred_date_range_end: Optional[datetime] = None
    use_ai_scheduling: bool = True


class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    status: Optional[str] = None


class MeetingOut(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    status: str
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    duration_minutes: int
    timezone: str
    organizer_id: str
    meet_link: Optional[str] = None
    reschedule_count: int
    created_at: datetime

    class Config:
        from_attributes = True


class MeetingDetailOut(MeetingOut):
    participants: List[ParticipantOut] = []
    ai_suggestion: Optional[str] = None
    ai_alternatives: Optional[List[Dict[str, Any]]] = None
    reschedule_reason: Optional[str] = None
    organizer_name: Optional[str] = None


class ScheduleBlockCreate(BaseModel):
    title: str
    start_time: datetime
    end_time: datetime
    block_type: str = "busy"
    color: Optional[str] = None


class ScheduleBlockOut(BaseModel):
    id: str
    user_id: str
    title: str
    start_time: datetime
    end_time: datetime
    block_type: str
    source: str
    color: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationOut(BaseModel):
    id: str
    user_id: str
    title: str
    message: str
    type: str
    is_read: bool
    meeting_id: Optional[str] = None
    action_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class AIScheduleRequest(BaseModel):
    meeting_title: str
    duration_minutes: int
    participants: List[ParticipantIn]
    date_range_start: datetime
    date_range_end: datetime
    timezone: str = "Asia/Singapore"
    preferences: Optional[str] = None


class TimeSlot(BaseModel):
    start_time: datetime
    end_time: datetime
    score: float
    reason: str


class AIScheduleResponse(BaseModel):
    recommended_slot: TimeSlot
    alternatives: List[TimeSlot]
    explanation: str
    conflicts: List[str]


class RescheduleRequest(BaseModel):
    meeting_id: str
    absent_participant_id: str
    reason: str


class RescheduleDecision(BaseModel):
    should_reschedule: bool
    reason: str
    absent_weight: int
    threshold: int
    new_suggested_time: Optional[TimeSlot] = None
    email_draft: Optional[str] = None

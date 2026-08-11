from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from datetime import datetime, timedelta
from typing import List, Optional
import uuid

from app.database import get_db
from app.models.meeting import Meeting, MeetingParticipant, MeetingStatus, Notification
from app.models.user import User
from app.schemas.meeting import (
    MeetingCreate, MeetingUpdate, MeetingOut, MeetingDetailOut,
    AIScheduleRequest, AIScheduleResponse, RescheduleRequest, RescheduleDecision,
)
from app.api.deps import get_current_user
from app.agent.scheduler import ai_schedule_meeting
from app.agent.conflict_resolver import resolve_conflict
from app.agent.gemini_assistant import gemini
from app.services.calendar_service import create_calendar_event, update_calendar_event
from app.services.gmail_service import send_meeting_invite, send_reschedule_notice, send_absent_notice
from app.config import MOCK_TEAM_MEMBERS, ROLE_WEIGHTS
from app.api.ws import manager as ws_manager

router = APIRouter(prefix="/meetings", tags=["meetings"])


def _build_participant_dict(p: MeetingParticipant) -> dict:
    return {
        "user_id": p.user_id,
        "name": p.name,
        "email": p.email,
        "role": p.role,
        "weight": p.weight,
        "is_mock": p.is_mock,
    }


async def _create_notification(
    db: AsyncSession,
    user_id: str,
    title: str,
    message: str,
    notif_type: str = "info",
    meeting_id: Optional[str] = None,
):
    notif = Notification(
        id=str(uuid.uuid4()),
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        meeting_id=meeting_id,
    )
    db.add(notif)
    await db.flush()

    # Push via WebSocket
    await ws_manager.send_to_user(user_id, {
        "type": "notification",
        "data": {
            "id": notif.id,
            "title": title,
            "message": message,
            "notif_type": notif_type,
            "meeting_id": meeting_id,
            "created_at": notif.created_at.isoformat(),
        },
    })


# ── GET /meetings ─────────────────────────────────────────────────────────────

@router.get("/", response_model=List[MeetingDetailOut])
async def list_meetings(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Meeting).where(Meeting.organizer_id == current_user.id)
        .order_by(Meeting.created_at.desc())
    )
    meetings = result.scalars().all()

    output = []
    for m in meetings:
        parts_result = await db.execute(
            select(MeetingParticipant).where(MeetingParticipant.meeting_id == m.id)
        )
        parts = parts_result.scalars().all()
        output.append(MeetingDetailOut(
            id=m.id, title=m.title, description=m.description, status=m.status,
            start_time=m.start_time, end_time=m.end_time,
            duration_minutes=m.duration_minutes, timezone=m.timezone,
            organizer_id=m.organizer_id, meet_link=m.meet_link,
            reschedule_count=m.reschedule_count, created_at=m.created_at,
            participants=[
                {"id": p.id, "user_id": p.user_id, "email": p.email, "name": p.name,
                 "role": p.role, "status": p.status, "is_mock": p.is_mock,
                 "weight": p.weight, "responded_at": p.responded_at}
                for p in parts
            ],
            ai_suggestion=m.ai_suggestion,
            ai_alternatives=m.ai_alternatives,
            reschedule_reason=m.reschedule_reason,
            organizer_name=current_user.name,
        ))
    return output


# ── GET /meetings/{id} ────────────────────────────────────────────────────────

@router.get("/{meeting_id}", response_model=MeetingDetailOut)
async def get_meeting(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    parts_result = await db.execute(
        select(MeetingParticipant).where(MeetingParticipant.meeting_id == meeting_id)
    )
    parts = parts_result.scalars().all()

    return MeetingDetailOut(
        id=meeting.id, title=meeting.title, description=meeting.description,
        status=meeting.status, start_time=meeting.start_time, end_time=meeting.end_time,
        duration_minutes=meeting.duration_minutes, timezone=meeting.timezone,
        organizer_id=meeting.organizer_id, meet_link=meeting.meet_link,
        reschedule_count=meeting.reschedule_count, created_at=meeting.created_at,
        participants=[
            {"id": p.id, "user_id": p.user_id, "email": p.email, "name": p.name,
             "role": p.role, "status": p.status, "is_mock": p.is_mock,
             "weight": p.weight, "responded_at": p.responded_at}
            for p in parts
        ],
        ai_suggestion=meeting.ai_suggestion,
        ai_alternatives=meeting.ai_alternatives,
        reschedule_reason=meeting.reschedule_reason,
        organizer_name=current_user.name,
    )


# ── POST /meetings/schedule (AI scheduling) ───────────────────────────────────

@router.post("/schedule", response_model=MeetingDetailOut)
async def schedule_meeting(
    payload: MeetingCreate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """AI-powered meeting scheduler."""

    # Default date range: next 7 days
    now = datetime.utcnow()
    date_start = payload.preferred_date_range_start or now + timedelta(hours=1)
    date_end = payload.preferred_date_range_end or now + timedelta(days=7)

    # Build participant list (include real user + selected participants)
    participants = []
    real_user_part = {
        "user_id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "role": current_user.role,
        "weight": ROLE_WEIGHTS.get(current_user.role, 20),
        "is_mock": False,
    }
    participants.append(real_user_part)

    for p in payload.participants:
        if p.user_id != current_user.id:
            participants.append({
                "user_id": p.user_id,
                "name": p.name,
                "email": p.email,
                "role": p.role,
                "weight": ROLE_WEIGHTS.get(p.role, 20),
                "is_mock": p.is_mock,
            })

    # Get Google Calendar busy slots for ALL real participants
    google_busy = {}
    from app.services.calendar_service import get_user_busy_slots

    # Current user
    if current_user.google_access_token:
        busy = await get_user_busy_slots(current_user, date_start, date_end, payload.timezone)
        google_busy[current_user.id] = busy

    # Other real participants — look them up in DB and query their calendars
    real_participant_ids = [
        p.user_id for p in payload.participants
        if not p.is_mock and p.user_id != current_user.id
    ]
    if real_participant_ids:
        real_users_result = await db.execute(
            select(User).where(User.id.in_(real_participant_ids))
        )
        real_users = real_users_result.scalars().all()
        for ru in real_users:
            if ru.google_access_token:
                busy = await get_user_busy_slots(ru, date_start, date_end, payload.timezone)
                google_busy[ru.id] = busy

    # Run AI scheduling
    schedule_result = await ai_schedule_meeting(
        meeting_title=payload.title,
        duration_minutes=payload.duration_minutes,
        participants=participants,
        date_range_start=date_start,
        date_range_end=date_end,
        timezone=payload.timezone,
        google_busy_slots=google_busy,
        preferences=payload.description or "",
    )

    if not schedule_result.get("success"):
        raise HTTPException(
            status_code=422,
            detail=schedule_result.get("error", "Could not find suitable meeting time"),
        )

    best_slot = schedule_result["recommended_slot"]
    start_dt = datetime.fromisoformat(best_slot["start"].replace("Z", "+00:00"))
    end_dt = datetime.fromisoformat(best_slot["end"].replace("Z", "+00:00"))

    # Create meeting in DB
    meeting = Meeting(
        id=str(uuid.uuid4()),
        title=payload.title,
        description=payload.description,
        status=MeetingStatus.SCHEDULED,
        start_time=start_dt,
        end_time=end_dt,
        duration_minutes=payload.duration_minutes,
        timezone=payload.timezone,
        organizer_id=current_user.id,
        ai_suggestion=schedule_result.get("explanation"),
        ai_alternatives=[
            {"start": s["start"], "end": s["end"],
             "available": s.get("available_participants", []),
             "score": s.get("score", 0)}
            for s in schedule_result.get("alternatives", [])
        ],
    )
    db.add(meeting)
    await db.flush()

    # Add participants
    for p in participants:
        participant = MeetingParticipant(
            id=str(uuid.uuid4()),
            meeting_id=meeting.id,
            user_id=p["user_id"],
            real_user_id=None if p["is_mock"] else p["user_id"],  # FK only for real users
            email=p["email"],
            name=p["name"],
            role=p["role"],
            is_mock=p["is_mock"],
            weight=p["weight"],
            status="invited",
        )
        db.add(participant)

    await db.commit()
    await db.refresh(meeting)

    # Background: create Google Calendar event + send emails
    background_tasks.add_task(
        _post_schedule_tasks,
        meeting_id=meeting.id,
        organizer=current_user,
        participants=participants,
        start_dt=start_dt,
        end_dt=end_dt,
        ai_explanation=schedule_result.get("explanation", ""),
    )

    # Notification
    await _create_notification(
        db, current_user.id,
        title="Meeting Scheduled",
        message=f'"{payload.title}" scheduled for {start_dt.strftime("%a, %b %d at %I:%M %p")} by AI',
        notif_type="success",
        meeting_id=meeting.id,
    )
    await db.commit()

    parts_result = await db.execute(
        select(MeetingParticipant).where(MeetingParticipant.meeting_id == meeting.id)
    )
    parts = parts_result.scalars().all()

    return MeetingDetailOut(
        id=meeting.id, title=meeting.title, description=meeting.description,
        status=meeting.status, start_time=meeting.start_time, end_time=meeting.end_time,
        duration_minutes=meeting.duration_minutes, timezone=meeting.timezone,
        organizer_id=meeting.organizer_id, meet_link=meeting.meet_link,
        reschedule_count=meeting.reschedule_count, created_at=meeting.created_at,
        participants=[
            {"id": p.id, "user_id": p.user_id, "email": p.email, "name": p.name,
             "role": p.role, "status": p.status, "is_mock": p.is_mock,
             "weight": p.weight, "responded_at": p.responded_at}
            for p in parts
        ],
        ai_suggestion=meeting.ai_suggestion,
        ai_alternatives=meeting.ai_alternatives,
        reschedule_reason=meeting.reschedule_reason,
        organizer_name=current_user.name,
    )


async def _post_schedule_tasks(meeting_id, organizer, participants, start_dt, end_dt, ai_explanation):
    """Background: create calendar event + send invite emails."""
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
        meeting = result.scalar_one_or_none()
        if not meeting:
            return

        attendee_emails = [p["email"] for p in participants if not p["is_mock"]]
        calendar_result = await create_calendar_event(
            user=organizer,
            title=meeting.title,
            start_time=start_dt,
            end_time=end_dt,
            description=meeting.description or "",
            attendee_emails=attendee_emails,
            timezone=meeting.timezone,
        )

        if calendar_result:
            meeting.google_event_id = calendar_result.get("event_id")
            meeting.meet_link = calendar_result.get("meet_link")
            await db.commit()

        # Send invite emails to real participants only
        time_str = start_dt.strftime("%A, %B %d, %Y at %I:%M %p")
        for p in participants:
            if not p["is_mock"] and p["email"] != organizer.email:
                await send_meeting_invite(
                    organizer_user=organizer,
                    recipient_email=p["email"],
                    recipient_name=p["name"],
                    meeting_title=meeting.title,
                    meeting_time=time_str,
                    meeting_id=meeting_id,
                    meet_link=meeting.meet_link,
                    description=meeting.description or "",
                    ai_explanation=ai_explanation,
                )


# ── POST /meetings/{id}/conflict ──────────────────────────────────────────────

@router.post("/{meeting_id}/conflict", response_model=RescheduleDecision)
async def report_conflict(
    meeting_id: str,
    payload: RescheduleRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Report that a participant cannot attend. AI decides whether to reschedule."""

    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    parts_result = await db.execute(
        select(MeetingParticipant).where(MeetingParticipant.meeting_id == meeting_id)
    )
    parts = parts_result.scalars().all()

    # Find absent participant
    absent = None
    for p in parts:
        if p.user_id == payload.absent_participant_id or p.email == payload.absent_participant_id:
            absent = p
            break

    if not absent:
        raise HTTPException(status_code=404, detail="Participant not found in this meeting")

    # Update participant status
    absent.status = "absent"
    absent.response_message = payload.reason
    absent.responded_at = datetime.utcnow()

    meeting_dict = {
        "id": meeting.id,
        "title": meeting.title,
        "description": meeting.description or "",
        "duration_minutes": meeting.duration_minutes,
        "timezone": meeting.timezone,
        "start_time": meeting.start_time,
        "organizer_name": current_user.name,
    }
    absent_dict = {
        "user_id": absent.user_id,
        "name": absent.name,
        "email": absent.email,
        "role": absent.role,
        "weight": absent.weight,
    }
    all_parts = [_build_participant_dict(p) for p in parts]

    decision = await resolve_conflict(
        meeting=meeting_dict,
        absent_participant=absent_dict,
        reason=payload.reason,
        all_participants=all_parts,
    )

    if decision["should_reschedule"] and decision.get("new_suggested_slot"):
        new_slot = decision["new_suggested_slot"]
        new_start = datetime.fromisoformat(new_slot["start"].replace("Z", "+00:00"))
        new_end = datetime.fromisoformat(new_slot["end"].replace("Z", "+00:00"))

        old_time = meeting.start_time.strftime("%a, %b %d at %I:%M %p") if meeting.start_time else "TBD"
        meeting.start_time = new_start
        meeting.end_time = new_end
        meeting.status = MeetingStatus.RESCHEDULED
        meeting.reschedule_reason = payload.reason
        meeting.reschedule_count += 1

        await _create_notification(
            db, current_user.id,
            title="Meeting Rescheduled",
            message=f'"{meeting.title}" rescheduled to {new_start.strftime("%a, %b %d at %I:%M %p")} — {absent.name} ({absent.role}) is unavailable',
            notif_type="warning",
            meeting_id=meeting_id,
        )

        background_tasks.add_task(
            _reschedule_tasks,
            organizer=current_user,
            meeting=meeting_dict,
            google_event_id=meeting.google_event_id,
            new_start=new_start,
            new_end=new_end,
            participants=all_parts,
            old_time=old_time,
            reason=payload.reason,
            absent_name=absent.name,
            timezone=meeting.timezone,
        )

        await db.commit()

        return RescheduleDecision(
            should_reschedule=True,
            reason=decision["reasoning"],
            absent_weight=decision["absent_weight"],
            threshold=decision["threshold"],
            new_suggested_time={
                "start_time": new_start,
                "end_time": new_end,
                "score": new_slot.get("score", 0),
                "reason": decision.get("message_to_team", ""),
            },
            email_draft=decision.get("email_body"),
        )

    else:
        # Meeting proceeds
        await _create_notification(
            db, current_user.id,
            title="Meeting Proceeds",
            message=f'"{meeting.title}" will continue as scheduled. {absent.name} ({absent.role}) is absent but not critical.',
            notif_type="info",
            meeting_id=meeting_id,
        )

        if meeting.start_time:
            background_tasks.add_task(
                send_absent_notice,
                current_user,
                absent.email,
                absent.name,
                meeting.title,
                meeting.start_time.strftime("%a, %b %d at %I:%M %p"),
                payload.reason,
            )

        await db.commit()

        return RescheduleDecision(
            should_reschedule=False,
            reason=decision["reasoning"],
            absent_weight=decision["absent_weight"],
            threshold=decision["threshold"],
            email_draft=decision.get("email_body"),
        )


async def _reschedule_tasks(organizer, meeting, google_event_id, new_start, new_end,
                             participants, old_time, reason, absent_name, timezone):
    if google_event_id:
        await update_calendar_event(organizer, google_event_id, new_start, new_end, timezone)

    new_time_str = new_start.strftime("%A, %B %d, %Y at %I:%M %p")
    for p in participants:
        if not p.get("is_mock") and p["email"] != organizer.email:
            await send_reschedule_notice(
                organizer, p["email"], p["name"],
                meeting["title"], old_time, new_time_str,
                f"{absent_name} is unavailable: {reason}",
            )


# ── POST /meetings/{id}/complete ─────────────────────────────────────────────

@router.post("/{meeting_id}/complete")
async def complete_meeting(
    meeting_id: str,
    notes: str = "",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark meeting as complete and optionally generate AI summary."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")

    meeting.status = MeetingStatus.COMPLETED

    summary = None
    if notes:
        parts_result = await db.execute(
            select(MeetingParticipant).where(MeetingParticipant.meeting_id == meeting_id)
        )
        parts = parts_result.scalars().all()
        participant_names = [p.name for p in parts]
        summary = await gemini.generate_meeting_summary(meeting.title, notes, participant_names)

    await db.commit()
    return {"status": "completed", "summary": summary}


# ── DELETE /meetings/{id} ─────────────────────────────────────────────────────

@router.delete("/{meeting_id}")
async def delete_meeting(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if meeting.organizer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    await db.delete(meeting)
    await db.commit()
    return {"message": "Meeting deleted"}


# ── GET /meetings/team/members ────────────────────────────────────────────────

MEMBER_COLORS = [
    "#6366f1", "#8b5cf6", "#ec4899", "#f59e0b",
    "#10b981", "#3b82f6", "#ef4444", "#14b8a6",
]

@router.get("/team/members")
async def get_team_members(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return all real registered users + mock team members."""
    # Fetch all real users from DB
    result = await db.execute(
        select(User).where(User.is_mock == False, User.is_active == True)
    )
    real_users = result.scalars().all()

    members = []
    for idx, u in enumerate(real_users):
        members.append({
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "role": u.role,
            "picture": u.picture,
            "weight": ROLE_WEIGHTS.get(u.role, 20),
            "avatar": "".join(w[0].upper() for w in u.name.split()[:2]),
            "color": MEMBER_COLORS[idx % len(MEMBER_COLORS)],
            "is_mock": False,
            "is_current_user": u.id == current_user.id,
            "has_calendar_access": bool(u.google_refresh_token),
        })

    # Append mock members
    members += MOCK_TEAM_MEMBERS
    return members


# ── POST /meetings/ai/natural-language ───────────────────────────────────────

@router.post("/ai/natural-language")
async def natural_language_schedule(
    query: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Parse a natural language scheduling request using all real + mock members."""
    # Real users from DB
    result = await db.execute(
        select(User).where(User.is_mock == False, User.is_active == True)
    )
    real_users = result.scalars().all()
    all_members = [
        {"id": u.id, "name": u.name, "email": u.email, "role": u.role, "is_mock": False}
        for u in real_users
    ]
    # Append mock members
    for m in MOCK_TEAM_MEMBERS:
        all_members.append({
            "id": m["id"], "name": m["name"],
            "email": m["email"], "role": m["role"], "is_mock": True,
        })
    result = await gemini.parse_natural_language_request(query, all_members)
    return result

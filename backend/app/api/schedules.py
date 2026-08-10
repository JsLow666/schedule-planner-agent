from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from datetime import datetime
from typing import List, Optional
import uuid

from app.database import get_db
from app.models.meeting import ScheduleBlock
from app.models.user import User
from app.schemas.meeting import ScheduleBlockCreate, ScheduleBlockOut
from app.api.deps import get_current_user
from app.config import MOCK_TEAM_MEMBERS
from app.agent.scheduler import get_mock_busy_slots

router = APIRouter(prefix="/schedules", tags=["schedules"])


@router.get("/", response_model=List[ScheduleBlockOut])
async def get_my_schedule(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current user's schedule blocks."""
    query = select(ScheduleBlock).where(ScheduleBlock.user_id == current_user.id)
    if start:
        query = query.where(ScheduleBlock.end_time >= start)
    if end:
        query = query.where(ScheduleBlock.start_time <= end)
    query = query.order_by(ScheduleBlock.start_time)

    result = await db.execute(query)
    blocks = result.scalars().all()
    return blocks


@router.post("/", response_model=ScheduleBlockOut)
async def create_block(
    payload: ScheduleBlockCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    block = ScheduleBlock(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        title=payload.title,
        start_time=payload.start_time,
        end_time=payload.end_time,
        block_type=payload.block_type,
        source="manual",
        color=payload.color,
    )
    db.add(block)
    await db.commit()
    await db.refresh(block)
    return block


@router.delete("/{block_id}")
async def delete_block(
    block_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ScheduleBlock).where(ScheduleBlock.id == block_id))
    block = result.scalar_one_or_none()
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    if block.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.delete(block)
    await db.commit()
    return {"ok": True}


@router.get("/team/overview")
async def get_team_overview(
    start: datetime,
    end: datetime,
    current_user: User = Depends(get_current_user),
):
    """Get mock team members' busy slots for the team overview page."""
    overview = []

    # Real user's data placeholder
    overview.append({
        "member": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "role": current_user.role,
            "avatar": "".join(w[0].upper() for w in current_user.name.split()[:2]),
            "color": "#6366f1",
            "is_mock": False,
        },
        "busy_slots": [],  # Will be fetched from Google Calendar on frontend
    })

    # Mock members
    for member in MOCK_TEAM_MEMBERS:
        busy = get_mock_busy_slots(member["id"], start, end)
        overview.append({
            "member": member,
            "busy_slots": busy,
        })

    return overview


@router.get("/sync/google")
async def sync_google_calendar(
    start: Optional[datetime] = None,
    end: Optional[datetime] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Sync user's Google Calendar events to local DB."""
    if not current_user.google_access_token:
        raise HTTPException(status_code=400, detail="Google account not connected")

    from app.services.calendar_service import build_calendar_service
    from datetime import timedelta
    import pytz

    service = build_calendar_service(current_user)
    if not service:
        raise HTTPException(status_code=400, detail="Could not connect to Google Calendar")

    now = datetime.utcnow()
    time_min = (start or now).isoformat() + "Z"
    time_max = (end or (now + timedelta(days=30))).isoformat() + "Z"

    try:
        events_result = service.events().list(
            calendarId="primary",
            timeMin=time_min,
            timeMax=time_max,
            maxResults=100,
            singleEvents=True,
            orderBy="startTime",
        ).execute()

        events = events_result.get("items", [])
        synced = 0

        for event in events:
            if event.get("status") == "cancelled":
                continue
            start_raw = event["start"].get("dateTime", event["start"].get("date"))
            end_raw = event["end"].get("dateTime", event["end"].get("date"))
            if not start_raw or not end_raw:
                continue

            try:
                s = datetime.fromisoformat(start_raw.replace("Z", "+00:00"))
                e = datetime.fromisoformat(end_raw.replace("Z", "+00:00"))
            except ValueError:
                continue

            google_id = event.get("id")
            existing = await db.execute(
                select(ScheduleBlock).where(
                    and_(ScheduleBlock.google_event_id == google_id,
                         ScheduleBlock.user_id == current_user.id)
                )
            )
            if existing.scalar_one_or_none():
                continue

            block = ScheduleBlock(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                title=event.get("summary", "Busy"),
                start_time=s,
                end_time=e,
                block_type="busy",
                source="google_calendar",
                google_event_id=google_id,
            )
            db.add(block)
            synced += 1

        await db.commit()
        return {"synced": synced, "total_events": len(events)}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sync failed: {str(e)}")

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.user import User
from app.models.meeting import Notification
from app.schemas.user import UserOut, UserUpdate
from app.api.deps import get_current_user
from app.config import ROLE_WEIGHTS
from typing import List

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
async def get_profile(current_user: User = Depends(get_current_user)):
    return UserOut(
        id=current_user.id, email=current_user.email, name=current_user.name,
        role=current_user.role, picture=current_user.picture,
        is_active=current_user.is_active, is_mock=current_user.is_mock,
        weight=ROLE_WEIGHTS.get(current_user.role, 20),
        created_at=current_user.created_at,
    )


@router.patch("/me", response_model=UserOut)
async def update_profile(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.name:
        current_user.name = payload.name
    if payload.role:
        current_user.role = payload.role
    await db.commit()
    await db.refresh(current_user)
    return UserOut(
        id=current_user.id, email=current_user.email, name=current_user.name,
        role=current_user.role, picture=current_user.picture,
        is_active=current_user.is_active, is_mock=current_user.is_mock,
        weight=ROLE_WEIGHTS.get(current_user.role, 20),
        created_at=current_user.created_at,
    )


@router.get("/notifications")
async def get_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limit: int = 20,
):
    result = await db.execute(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    )
    notifs = result.scalars().all()
    return [
        {
            "id": n.id, "title": n.title, "message": n.message,
            "type": n.type, "is_read": n.is_read,
            "meeting_id": n.meeting_id, "created_at": n.created_at.isoformat(),
        }
        for n in notifs
    ]


@router.post("/notifications/{notif_id}/read")
async def mark_read(
    notif_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Notification).where(Notification.id == notif_id))
    notif = result.scalar_one_or_none()
    if notif and notif.user_id == current_user.id:
        notif.is_read = True
        await db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
async def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Notification).where(
            Notification.user_id == current_user.id,
            Notification.is_read == False
        )
    )
    notifs = result.scalars().all()
    for n in notifs:
        n.is_read = True
    await db.commit()
    return {"marked": len(notifs)}

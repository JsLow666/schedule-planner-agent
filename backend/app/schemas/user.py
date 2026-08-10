from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class UserBase(BaseModel):
    email: EmailStr
    name: str
    role: str = "employee"
    picture: Optional[str] = None


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    picture: Optional[str] = None


class UserOut(UserBase):
    id: str
    is_active: bool
    is_mock: bool
    weight: int
    created_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_with_weight(cls, user):
        from app.config import ROLE_WEIGHTS
        data = {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "picture": user.picture,
            "is_active": user.is_active,
            "is_mock": user.is_mock,
            "weight": ROLE_WEIGHTS.get(user.role, 20),
            "created_at": user.created_at,
        }
        return cls(**data)


class UserWithToken(BaseModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"


class GoogleAuthURL(BaseModel):
    auth_url: str
    state: str

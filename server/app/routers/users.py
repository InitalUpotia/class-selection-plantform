"""匿名用户接口。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import create_anonymous_user, get_current_user
from ..db import get_db
from ..models import User
from ..schemas import AnonIdUpdate, AnonUserOut, UserOut

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/anonymous", response_model=AnonUserOut, status_code=status.HTTP_201_CREATED)
def create_anon(db: Session = Depends(get_db)):
    user, token = create_anonymous_user(db)
    return {
        "id": user.id,
        "anonId": user.anon_id,
        "username": user.username,
        "role": user.role,
        "token": token,
    }


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "anonId": user.anon_id,
        "username": user.username,
        "role": user.role,
    }


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: AnonIdUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    anon_id = payload.anonId.strip()
    exists = db.query(User.id).filter(User.anon_id == anon_id, User.id != user.id).first()
    if exists:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="这个匿名昵称已被使用，请再换一个")
    user.anon_id = anon_id
    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "anonId": user.anon_id,
        "username": user.username,
        "role": user.role,
    }

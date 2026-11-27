"""注册、登录、退出与账号设置。"""
from __future__ import annotations

import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import (
    get_current_user,
    hash_password,
    hash_token,
    verify_password,
)
from ..db import get_db
from ..models import User
from ..schemas import AuthLogin, AuthOut, AuthRegister, AuthUpdate, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def user_payload(user: User) -> dict:
    return {
        "id": user.id,
        "anonId": user.anon_id,
        "username": user.username,
        "role": user.role,
    }


def issue_token(user: User, db: Session) -> str:
    token = secrets.token_urlsafe(32)
    user.token_hash = hash_token(token)
    db.commit()
    db.refresh(user)
    return token


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(payload: AuthRegister, db: Session = Depends(get_db)):
    username = payload.username.strip()
    if len(username) < 3:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="用户名至少 3 个字符")
    if db.query(User.id).filter(User.username == username).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="用户名已存在")

    nickname = (payload.nickname or username).strip()
    if not nickname:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="昵称不能为空")
    if db.query(User.id).filter(User.anon_id == nickname).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="昵称已被使用，请换一个")

    user = User(
        anon_id=nickname,
        username=username,
        password_hash=hash_password(payload.password),
        token_hash=hash_token("pending-" + secrets.token_hex(16)),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = issue_token(user, db)
    return {"token": token, "user": user_payload(user)}


@router.post("/login", response_model=AuthOut)
def login(payload: AuthLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误")
    token = issue_token(user, db)
    return {"token": token, "user": user_payload(user)}


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 轮换 token，使旧 token 立即失效
    user.token_hash = hash_token("logged-out-" + secrets.token_hex(16))
    db.commit()
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_payload(user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: AuthUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.nickname is not None:
        nickname = payload.nickname.strip()
        if not nickname:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="昵称不能为空")
        exists = (
            db.query(User.id)
            .filter(User.anon_id == nickname, User.id != user.id)
            .first()
        )
        if exists:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="昵称已被使用")
        user.anon_id = nickname

    if payload.password is not None:
        user.password_hash = hash_password(payload.password)

    db.commit()
    db.refresh(user)
    return user_payload(user)

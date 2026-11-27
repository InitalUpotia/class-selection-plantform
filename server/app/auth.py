"""账号、匿名身份与管理员鉴权。

- 匿名用户：服务端生成随机 token，只把 SHA-256 存库；
- 注册/登录：用户名 + PBKDF2 密码哈希，登录后轮换 token；
- 管理员：role='admin' 的账号，接口按 Bearer token 校验角色。
正式上线应换成 HTTPS + JWT/OAuth + 更完整的会话管理。
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from .db import get_db
from .models import User, utcnow

ANON_A = ["夜跑的", "赶due的", "泡图书馆的", "吃食堂二楼的", "爱猫的", "弹吉他的", "早八冲刺的", "打代码的"]
ANON_B = ["橘子", "海豚", "月亮", "松饼", "海苔", "拿铁", "考拉", "汤圆", "云朵", "竹子"]

ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "123456")
PBKDF2_ITERATIONS = 120_000


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        algorithm, iterations, salt_hex, hash_hex = stored.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
        )
        return hmac.compare_digest(digest.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


def gen_anon_id() -> str:
    return (
        secrets.choice(ANON_A)
        + secrets.choice(ANON_B)
        + "#"
        + secrets.token_hex(2).upper()
    )


def create_anonymous_user(db: Session) -> tuple[User, str]:
    token = secrets.token_urlsafe(32)
    anon_id = gen_anon_id()
    for _ in range(20):
        if not db.query(User.id).filter(User.anon_id == anon_id).first():
            break
        anon_id = gen_anon_id()

    user = User(
        anon_id=anon_id,
        username=None,
        password_hash=None,
        token_hash=hash_token(token),
        role="user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user, token


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="缺少登录凭证")
    token = authorization[7:].strip()
    user = db.query(User).filter(User.token_hash == hash_token(token)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="登录凭证无效，请刷新页面")
    user.last_seen_at = utcnow()
    db.commit()
    return user


def get_optional_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User | None:
    """公开接口用：有合法 token 就返回用户，否则按游客处理。"""
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization[7:].strip()
    user = db.query(User).filter(User.token_hash == hash_token(token)).first()
    if user:
        user.last_seen_at = utcnow()
        db.commit()
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="需要管理员权限")
    return user


def get_admin_user(db: Session) -> User:
    """确保存在一个可登录的管理员账号；不存在则创建。"""
    admin = db.query(User).filter(User.role == "admin").first()
    if admin:
        if not admin.username:
            admin.username = ADMIN_USERNAME
        if not admin.password_hash:
            admin.password_hash = hash_password(ADMIN_PASSWORD)
        return admin

    admin = User(
        anon_id="管理员",
        username=ADMIN_USERNAME,
        password_hash=hash_password(ADMIN_PASSWORD),
        token_hash=hash_token("admin-" + secrets.token_hex(16)),
        role="admin",
    )
    db.add(admin)
    db.flush()
    return admin

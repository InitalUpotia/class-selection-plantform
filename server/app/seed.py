"""种子数据：从 server/seed_data.json 灌入三张表。

seed_data.json 根据 HDU-Digital-Media-Technology 与 HDU-Experience 两个公开
仓库中的课程指南整理，包含 20 门已审核课程、1 门待审课程、10 条已审核评价、
1 条待审评价。评价文字为改写整理，五维评分为整理时的估计，不是原始打分。
"""
from __future__ import annotations

import json
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from .auth import get_admin_user, hash_token
from .models import Course, Review, User

SEED_PATH = Path(__file__).resolve().parent.parent / "seed_data.json"


def _seed_timestamp(value: int | float | None, fallback: datetime) -> datetime:
    if not value:
        return fallback
    return datetime.fromtimestamp(float(value) / 1000, tz=timezone.utc)


def seed_database(db: Session) -> None:
    """幂等：已有课程则跳过；但始终确保管理员账号可登录。"""
    admin = get_admin_user(db)
    db.commit()

    if db.query(Course.id).first():
        return

    data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)

    # 先为所有出现过的匿名昵称建立 demo 用户，保证评价仍显示不同作者
    anon_ids = sorted({r["anonId"] for r in data.get("reviews", [])})
    users: dict[str, User] = {}
    for anon_id in anon_ids:
        user = User(
            anon_id=anon_id,
            token_hash=hash_token("seed-" + anon_id + "-" + secrets.token_hex(8)),
            role="user",
            created_at=now - timedelta(days=120),
            last_seen_at=now - timedelta(days=1),
        )
        db.add(user)
        users[anon_id] = user
    db.flush()

    creator = users.get("弹吉他的海苔#D330") or admin

    course_map: dict[str, Course] = {}
    for index, item in enumerate(data.get("courses", [])):
        is_approved = item.get("status") == "approved"
        created_at = now - timedelta(days=90 - index * 5) if is_approved else now - timedelta(days=1)
        course = Course(
            name=item["name"],
            teacher=item["teacher"],
            category=item["category"],
            credit=float(item.get("credit", 2)),
            intro=item.get("intro", ""),
            tags=list(item.get("tags", [])),
            status=item.get("status", "pending"),
            created_by_id=creator.id,
            created_at=created_at,
            updated_at=created_at,
            moderated_by_id=admin.id if is_approved else None,
            moderated_at=created_at if is_approved else None,
        )
        db.add(course)
        db.flush()
        course_map[item["id"]] = course

    for item in data.get("reviews", []):
        course = course_map.get(item["courseId"])
        user = users.get(item["anonId"])
        if not course or not user:
            continue
        dims = item.get("dims") or {}
        created_at = _seed_timestamp(item.get("time"), now - timedelta(days=30))
        is_approved = item.get("status", "approved") == "approved"
        review = Review(
            course_id=course.id,
            user_id=user.id,
            parent_id=None,
            content=item["text"],
            dim_diff=dims.get("diff"),
            dim_load=dims.get("load"),
            dim_exam=dims.get("exam"),
            dim_gain=dims.get("gain"),
            dim_fun=dims.get("fun"),
            tags=list(item.get("tags", [])),
            status=item.get("status", "approved"),
            created_at=created_at,
            updated_at=created_at,
            moderated_by_id=admin.id if is_approved else None,
            moderated_at=created_at if is_approved else None,
        )
        db.add(review)

    db.commit()


def reset_database(db: Session) -> None:
    """清空业务数据并重新灌种子；管理员账号保留。"""
    # 先删回复，再删顶层评价，避免自引用外键在批量删除时顺序不确定
    db.query(Review).filter(Review.parent_id.is_not(None)).delete(synchronize_session=False)
    db.query(Review).delete(synchronize_session=False)
    db.query(Course).delete(synchronize_session=False)
    db.query(User).filter(User.role != "admin").delete(synchronize_session=False)
    db.commit()
    seed_database(db)

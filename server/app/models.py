"""三张核心表：users / courses / reviews。

设计要点：
- 课程评价的“板块”就是 course_id；
- 回复用 parent_id 自关联；
- 五维评分是 5 个整数列，便于 SQL AVG 聚合；
- 顶层评价五维必填，回复为 NULL，聚合只统计 parent_id IS NULL 的 approved 评价。
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    anon_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    username: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="user")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("role IN ('user', 'admin')", name="ck_users_role"),
    )


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    teacher: Mapped[str] = mapped_column(String(50), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False, default="通识选修")
    credit: Mapped[float] = mapped_column(Float, nullable=False, default=2)
    intro: Mapped[str] = mapped_column(Text, nullable=False, default="")
    tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")

    created_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    moderated_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    moderated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    creator = relationship("User", foreign_keys=[created_by_id])
    moderator = relationship("User", foreign_keys=[moderated_by_id])
    reviews = relationship(
        "Review", back_populates="course", cascade="all, delete-orphan", passive_deletes=True
    )

    __table_args__ = (
        UniqueConstraint("name", "teacher", name="uq_courses_name_teacher"),
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_courses_status"),
        Index("ix_courses_status", "status"),
    )


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("reviews.id", ondelete="CASCADE"), nullable=True
    )

    content: Mapped[str] = mapped_column(Text, nullable=False)

    # 顶层评价必填；回复为 NULL
    dim_diff: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dim_load: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dim_exam: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dim_gain: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dim_fun: Mapped[int | None] = mapped_column(Integer, nullable=True)

    tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    moderated_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    moderated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    course = relationship("Course", back_populates="reviews")
    user = relationship("User", foreign_keys=[user_id])
    moderator = relationship("User", foreign_keys=[moderated_by_id])
    parent = relationship("Review", remote_side=[id], back_populates="children")
    children = relationship(
        "Review", back_populates="parent", cascade="all, delete-orphan", passive_deletes=True
    )

    __table_args__ = (
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_reviews_status"),
        CheckConstraint("dim_diff IS NULL OR dim_diff BETWEEN 1 AND 5", name="ck_reviews_dim_diff"),
        CheckConstraint("dim_load IS NULL OR dim_load BETWEEN 1 AND 5", name="ck_reviews_dim_load"),
        CheckConstraint("dim_exam IS NULL OR dim_exam BETWEEN 1 AND 5", name="ck_reviews_dim_exam"),
        CheckConstraint("dim_gain IS NULL OR dim_gain BETWEEN 1 AND 5", name="ck_reviews_dim_gain"),
        CheckConstraint("dim_fun IS NULL OR dim_fun BETWEEN 1 AND 5", name="ck_reviews_dim_fun"),
        CheckConstraint(
            "parent_id IS NOT NULL OR (dim_diff IS NOT NULL AND dim_load IS NOT NULL "
            "AND dim_exam IS NOT NULL AND dim_gain IS NOT NULL AND dim_fun IS NOT NULL)",
            name="ck_reviews_top_level_dims",
        ),
        CheckConstraint(
            "parent_id IS NULL OR (dim_diff IS NULL AND dim_load IS NULL "
            "AND dim_exam IS NULL AND dim_gain IS NULL AND dim_fun IS NULL)",
            name="ck_reviews_reply_dims",
        ),
        Index("ix_reviews_course_status", "course_id", "status"),
        Index("ix_reviews_parent", "parent_id"),
        Index("ix_reviews_status_created", "status", "created_at"),
        Index("ix_reviews_user", "user_id"),
    )

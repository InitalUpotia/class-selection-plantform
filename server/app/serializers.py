"""数据库对象 → 前端 JSON 的序列化与聚合查询。"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import Course, Review

DIM_KEYS = ["diff", "load", "exam", "gain", "fun"]
DIM_COLUMNS = [
    Review.dim_diff,
    Review.dim_load,
    Review.dim_exam,
    Review.dim_gain,
    Review.dim_fun,
]


def to_ms(dt: datetime | None) -> int | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return int(dt.timestamp() * 1000)


def course_to_dict(course: Course, stats: dict | None = None) -> dict:
    stats = stats or {}
    return {
        "id": course.id,
        "name": course.name,
        "teacher": course.teacher,
        "category": course.category,
        "credit": float(course.credit),
        "intro": course.intro or "",
        "tags": list(course.tags or []),
        "status": course.status,
        "createdAt": to_ms(course.created_at),
        "updatedAt": to_ms(course.updated_at),
        "reviewCount": int(stats.get("reviewCount", 0)),
        "avgDims": stats.get("avgDims"),
    }


def review_to_dict(review: Review, course_name: str | None = None) -> dict:
    dims = None
    if review.parent_id is None and review.dim_diff is not None:
        dims = {
            "diff": int(review.dim_diff),
            "load": int(review.dim_load or 0),
            "exam": int(review.dim_exam or 0),
            "gain": int(review.dim_gain or 0),
            "fun": int(review.dim_fun or 0),
        }
    return {
        "id": review.id,
        "courseId": review.course_id,
        "userId": review.user_id,
        "anonId": review.user.anon_id if review.user else "(已删除用户)",
        "parentId": review.parent_id,
        "text": review.content,
        "tags": list(review.tags or []),
        "dims": dims,
        "time": to_ms(review.created_at) or 0,
        "status": review.status,
        "courseName": course_name,
        "replies": [],
    }


def compute_course_stats(db: Session, course_ids: list[int]) -> dict[int, dict]:
    if not course_ids:
        return {}
    rows = (
        db.query(
            Review.course_id,
            func.count(Review.id),
            *[func.avg(col) for col in DIM_COLUMNS],
        )
        .filter(
            Review.course_id.in_(course_ids),
            Review.parent_id.is_(None),
            Review.status == "approved",
        )
        .group_by(Review.course_id)
        .all()
    )
    result: dict[int, dict] = {}
    for row in rows:
        course_id, count, *averages = row
        avg_dims = {
            key: round(float(value), 2)
            for key, value in zip(DIM_KEYS, averages)
            if value is not None
        }
        result[course_id] = {
            "reviewCount": int(count),
            "avgDims": avg_dims if avg_dims else None,
        }
    return result


def compute_global_avg(db: Session) -> dict[str, float] | None:
    row = (
        db.query(*[func.avg(col) for col in DIM_COLUMNS])
        .filter(Review.parent_id.is_(None), Review.status == "approved")
        .one()
    )
    avg = {
        key: round(float(value), 2)
        for key, value in zip(DIM_KEYS, row)
        if value is not None
    }
    return avg or None


def stats_counts(db: Session, is_admin: bool) -> dict:
    approved_courses = db.query(Course).filter(Course.status == "approved").count()
    approved_reviews = (
        db.query(Review)
        .filter(Review.status == "approved", Review.parent_id.is_(None))
        .count()
    )
    pending = 0
    if is_admin:
        pending = (
            db.query(Course).filter(Course.status == "pending").count()
            + db.query(Review).filter(Review.status == "pending").count()
        )
    return {
        "approvedCourses": approved_courses,
        "approvedReviews": approved_reviews,
        "pending": pending,
    }

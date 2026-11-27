"""管理员登录、待审列表、审核与重置。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from ..auth import require_admin
from ..db import get_db
from ..models import Course, Review, User, utcnow
from ..schemas import (
    AdminStatsOut,
    CourseOut,
    ModerationUpdate,
    PendingOut,
    ReviewOut,
)
from ..seed import reset_database
from ..serializers import compute_course_stats, course_to_dict, review_to_dict

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/pending", response_model=PendingOut)
def pending_items(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    courses = (
        db.query(Course)
        .filter(Course.status == "pending")
        .order_by(Course.created_at.desc())
        .all()
    )
    stats = compute_course_stats(db, [c.id for c in courses])

    reviews = (
        db.query(Review)
        .options(joinedload(Review.user), joinedload(Review.course))
        .filter(Review.status == "pending")
        .order_by(Review.created_at.desc())
        .all()
    )

    return {
        "courses": [course_to_dict(c, stats.get(c.id)) for c in courses],
        "reviews": [
            review_to_dict(r, course_name=r.course.name if r.course else None)
            for r in reviews
        ],
    }


@router.patch("/courses/{course_id}", response_model=CourseOut)
def moderate_course(
    course_id: int,
    payload: ModerationUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在")

    course.status = payload.status
    course.moderated_by_id = admin.id
    course.moderated_at = utcnow()
    course.updated_at = utcnow()
    db.commit()
    db.refresh(course)

    stats = compute_course_stats(db, [course.id]).get(course.id)
    return course_to_dict(course, stats)


@router.patch("/reviews/{review_id}", response_model=ReviewOut)
def moderate_review(
    review_id: int,
    payload: ModerationUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="评价不存在")

    review.status = payload.status
    review.moderated_by_id = admin.id
    review.moderated_at = utcnow()
    review.updated_at = utcnow()
    db.commit()
    db.refresh(review)

    return review_to_dict(review, course_name=review.course.name if review.course else None)


@router.get("/stats", response_model=AdminStatsOut)
def admin_stats(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    course_counts = {
        key: 0
        for key in ("pending", "approved", "rejected")
    }
    for status_value, count in (
        db.query(Course.status, func.count(Course.id)).group_by(Course.status).all()
    ):
        course_counts[status_value] = int(count)

    review_counts = {
        key: 0
        for key in ("pending", "approved", "rejected")
    }
    for status_value, count in (
        db.query(Review.status, func.count(Review.id)).group_by(Review.status).all()
    ):
        review_counts[status_value] = int(count)

    return {"courses": course_counts, "reviews": review_counts}


@router.post("/reset")
def reset_demo_data(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    reset_database(db)
    return {"ok": True}

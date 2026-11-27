"""一次性引导接口：当前用户 + 课程 + 评价 + 统计。

前端 hydrate() 只调这一个接口，就能保留现有 S.courses / S.reviews 结构。
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user
from ..db import get_db
from ..models import Course, Review, User
from ..schemas import BootstrapOut
from ..serializers import compute_course_stats, course_to_dict, review_to_dict, stats_counts

router = APIRouter(tags=["bootstrap"])


@router.get("/bootstrap", response_model=BootstrapOut)
def bootstrap(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    is_admin = user.role == "admin"

    course_query = db.query(Course)
    if not is_admin:
        course_query = course_query.filter(Course.status == "approved")
    courses = course_query.order_by(Course.created_at.desc()).all()
    course_stats = compute_course_stats(db, [c.id for c in courses])

    review_query = db.query(Review).options(joinedload(Review.user))
    if not is_admin:
        review_query = review_query.filter(Review.status == "approved")
    reviews = review_query.order_by(Review.created_at.desc()).all()

    return {
        "user": {
            "id": user.id,
            "anonId": user.anon_id,
            "username": user.username,
            "role": user.role,
        },
        "courses": [course_to_dict(c, course_stats.get(c.id)) for c in courses],
        "reviews": [review_to_dict(r) for r in reviews],
        "stats": stats_counts(db, is_admin),
        "isAdmin": is_admin,
    }

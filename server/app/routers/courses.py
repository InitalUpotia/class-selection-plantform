"""课程目录与课程评价读取接口。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user, get_optional_user
from ..db import get_db
from ..models import Course, Review, User
from ..schemas import CourseCreate, CourseDetailOut, CourseOut, ReviewOut
from ..serializers import compute_course_stats, compute_global_avg, course_to_dict, review_to_dict

router = APIRouter(prefix="/courses", tags=["courses"])


@router.get("", response_model=list[CourseOut])
def list_courses(
    status_filter: str = Query(default="approved", alias="status"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if status_filter not in ("approved", "pending", "rejected", "all"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="status 参数不合法")
    is_admin = current_user is not None and current_user.role == "admin"
    if status_filter != "approved" and not is_admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="只有管理员可以查看非公开课程")

    query = db.query(Course)
    if status_filter != "all":
        query = query.filter(Course.status == status_filter)
    courses = query.order_by(Course.created_at.desc()).all()
    stats = compute_course_stats(db, [c.id for c in courses])
    return [course_to_dict(course, stats.get(course.id)) for course in courses]


@router.get("/{course_id}", response_model=CourseDetailOut)
def get_course(
    course_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在")
    is_admin = current_user is not None and current_user.role == "admin"
    if course.status != "approved" and not is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在或未通过审核")

    stats = compute_course_stats(db, [course.id]).get(course.id)
    return {
        "course": course_to_dict(course, stats),
        "globalAvgDims": compute_global_avg(db),
    }


@router.post("", response_model=CourseOut, status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name = payload.name.strip()
    teacher = payload.teacher.strip()
    exists = (
        db.query(Course.id)
        .filter(Course.name == name, Course.teacher == teacher)
        .first()
    )
    if exists:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="课程库中已有同名课程（同名教师）")

    course = Course(
        name=name,
        teacher=teacher,
        category=payload.category,
        credit=payload.credit,
        intro=payload.intro.strip(),
        tags=payload.tags[:10],
        status="pending",
        created_by_id=user.id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return course_to_dict(course, None)


@router.get("/{course_id}/reviews", response_model=list[ReviewOut])
def list_course_reviews(
    course_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if not course:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在")
    is_admin = current_user is not None and current_user.role == "admin"
    if course.status != "approved" and not is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在或未通过审核")

    top_query = (
        db.query(Review)
        .options(joinedload(Review.user))
        .filter(Review.course_id == course_id, Review.parent_id.is_(None))
    )
    if not is_admin:
        top_query = top_query.filter(Review.status == "approved")
    top_reviews = top_query.order_by(Review.created_at.desc()).all()

    top_ids = [review.id for review in top_reviews]
    replies: list[Review] = []
    if top_ids:
        reply_query = (
            db.query(Review)
            .options(joinedload(Review.user))
            .filter(Review.parent_id.in_(top_ids))
        )
        if not is_admin:
            reply_query = reply_query.filter(Review.status == "approved")
        replies = reply_query.order_by(Review.created_at.asc()).all()

    replies_by_parent: dict[int, list[dict]] = {}
    for reply in replies:
        replies_by_parent.setdefault(reply.parent_id, []).append(review_to_dict(reply))

    result = []
    for review in top_reviews:
        item = review_to_dict(review)
        item["replies"] = replies_by_parent.get(review.id, [])
        result.append(item)
    return result

"""写评价与回复接口。"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..db import get_db
from ..models import Course, Review, User
from ..schemas import ReplyCreate, ReviewCreate, ReviewOut
from ..serializers import review_to_dict

router = APIRouter(tags=["reviews"])


@router.post("/courses/{course_id}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_review(
    course_id: int,
    payload: ReviewCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    course = db.get(Course, course_id)
    if not course or course.status != "approved":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="课程不存在或未通过审核")

    review = Review(
        course_id=course.id,
        user_id=user.id,
        parent_id=None,
        content=payload.text.strip(),
        dim_diff=payload.dims.diff,
        dim_load=payload.dims.load,
        dim_exam=payload.dims.exam,
        dim_gain=payload.dims.gain,
        dim_fun=payload.dims.fun,
        tags=payload.tags[:10],
        status="pending",
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return review_to_dict(review)


@router.post("/reviews/{review_id}/replies", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def create_reply(
    review_id: int,
    payload: ReplyCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parent = db.get(Review, review_id)
    if not parent or parent.status != "approved":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="要回复的评价不存在或未通过审核")

    # 只保留一层回复：回复“回复”时也挂到顶层评价下
    root_id = parent.parent_id or parent.id

    reply = Review(
        course_id=parent.course_id,
        user_id=user.id,
        parent_id=root_id,
        content=payload.text.strip(),
        dim_diff=None,
        dim_load=None,
        dim_exam=None,
        dim_gain=None,
        dim_fun=None,
        tags=[],
        status="pending",
    )
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return review_to_dict(reply)

"""Pydantic 入参/出参。字段名沿用前端使用的 camelCase，减少前端改动。"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Category = Literal["公共基础", "专业课程", "通识选修", "思政课程"]
ModerationStatus = Literal["approved", "rejected"]


class Dims(BaseModel):
    diff: int = Field(ge=1, le=5)
    load: int = Field(ge=1, le=5)
    exam: int = Field(ge=1, le=5)
    gain: int = Field(ge=1, le=5)
    fun: int = Field(ge=1, le=5)


class UserOut(BaseModel):
    id: int
    anonId: str
    username: str | None = None
    role: str


class AnonUserOut(UserOut):
    token: str


class AuthRegister(BaseModel):
    username: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=6, max_length=72)
    nickname: str | None = Field(default=None, min_length=1, max_length=32)


class AuthLogin(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=72)


class AuthUpdate(BaseModel):
    nickname: str | None = Field(default=None, min_length=1, max_length=32)
    password: str | None = Field(default=None, min_length=6, max_length=72)


class AuthOut(BaseModel):
    token: str
    user: UserOut


class AnonIdUpdate(BaseModel):
    anonId: str = Field(min_length=2, max_length=64)


class CourseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    teacher: str = Field(min_length=1, max_length=50)
    category: Category = "通识选修"
    credit: float = Field(default=2, ge=0, le=20)
    intro: str = Field(default="", max_length=1000)
    tags: list[str] = Field(default_factory=list)


class CourseOut(BaseModel):
    id: int
    name: str
    teacher: str
    category: str
    credit: float
    intro: str
    tags: list[str] = Field(default_factory=list)
    status: str
    createdAt: int | None = None
    updatedAt: int | None = None
    reviewCount: int = 0
    avgDims: dict[str, float] | None = None


class ReviewCreate(BaseModel):
    text: str = Field(min_length=10, max_length=2000)
    dims: Dims
    tags: list[str] = Field(default_factory=list)


class ReplyCreate(BaseModel):
    text: str = Field(min_length=2, max_length=1000)


class ReviewOut(BaseModel):
    id: int
    courseId: int
    userId: int
    anonId: str
    parentId: int | None = None
    text: str
    tags: list[str] = Field(default_factory=list)
    dims: dict[str, int] | None = None
    time: int
    status: str
    courseName: str | None = None
    replies: list["ReviewOut"] = Field(default_factory=list)


class StatsOut(BaseModel):
    approvedCourses: int
    approvedReviews: int
    pending: int


class BootstrapOut(BaseModel):
    user: UserOut
    courses: list[CourseOut]
    reviews: list[ReviewOut]
    stats: StatsOut
    isAdmin: bool


class CourseDetailOut(BaseModel):
    course: CourseOut
    globalAvgDims: dict[str, float] | None = None


class PendingOut(BaseModel):
    courses: list[CourseOut]
    reviews: list[ReviewOut]


class ModerationUpdate(BaseModel):
    status: ModerationStatus


class AdminStatsOut(BaseModel):
    courses: dict[str, int]
    reviews: dict[str, int]


ReviewOut.model_rebuild()

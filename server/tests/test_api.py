"""后端 API 回归测试。

运行：cd server && .venv/Scripts/python -m pytest -q
"""
from __future__ import annotations

import os
import tempfile
import uuid
from pathlib import Path

import pytest

# 必须在导入 app 之前指定测试数据库与管理员账号
TEST_DB = Path(tempfile.mkdtemp(prefix="coursehub_test_")) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"
os.environ["ADMIN_USERNAME"] = "admin"
os.environ["ADMIN_PASSWORD"] = "123456"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

ADMIN_CREDENTIALS = {"username": "admin", "password": "123456"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client

    from app.db import engine

    engine.dispose()
    TEST_DB.unlink(missing_ok=True)


@pytest.fixture(scope="module")
def admin_headers(client: TestClient):
    response = client.post("/api/auth/login", json=ADMIN_CREDENTIALS)
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


@pytest.fixture()
def anon(client: TestClient, admin_headers):
    """每个测试前重置种子数据，再创建一个新的匿名用户。"""
    reset = client.post("/api/admin/reset", headers=admin_headers)
    assert reset.status_code == 200

    response = client.post("/api/users/anonymous")
    assert response.status_code == 201
    user = response.json()
    headers = {"Authorization": f"Bearer {user['token']}"}
    return {"user": user, "headers": headers}


def test_health(client: TestClient):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["ok"] is True


def test_bootstrap_requires_auth(client: TestClient):
    assert client.get("/api/bootstrap").status_code == 401


def test_public_bootstrap_seed(client: TestClient, anon):
    response = client.get("/api/bootstrap", headers=anon["headers"])
    assert response.status_code == 200
    data = response.json()

    assert data["isAdmin"] is False
    assert data["user"]["username"] is None
    assert len(data["courses"]) == 20
    assert len(data["reviews"]) == 10
    assert data["stats"] == {"approvedCourses": 20, "approvedReviews": 10, "pending": 0}
    reviewed = [c for c in data["courses"] if c["reviewCount"] > 0]
    assert reviewed
    assert reviewed[0]["avgDims"] is not None
    assert "diff" in reviewed[0]["avgDims"]


def test_admin_bootstrap_seed(client: TestClient, admin_headers):
    response = client.get("/api/bootstrap", headers=admin_headers)
    assert response.status_code == 200
    data = response.json()

    assert data["isAdmin"] is True
    assert data["user"]["role"] == "admin"
    assert len(data["courses"]) == 21  # 20 approved + 1 pending
    assert len(data["reviews"]) == 11  # 10 approved + 1 pending
    assert data["stats"]["pending"] == 2


def test_create_course_and_moderate(client: TestClient, anon, admin_headers):
    name = "接口测试课程" + uuid.uuid4().hex[:4]
    payload = {
        "name": name,
        "teacher": "测试老师",
        "category": "通识选修",
        "credit": 2,
        "intro": "用于验证建课与审核流程",
        "tags": ["轻松"],
    }

    created = client.post("/api/courses", json=payload, headers=anon["headers"])
    assert created.status_code == 201, created.text
    course = created.json()
    assert course["status"] == "pending"
    assert course["id"] > 0

    # 同名同教师重复提交
    duplicate = client.post("/api/courses", json=payload, headers=anon["headers"])
    assert duplicate.status_code == 409

    # 未审核课程不出现在公开 bootstrap
    public = client.get("/api/bootstrap", headers=anon["headers"]).json()
    assert all(c["id"] != course["id"] for c in public["courses"])

    # 管理员待审列表能查到
    pending = client.get("/api/admin/pending", headers=admin_headers)
    assert pending.status_code == 200
    assert any(c["id"] == course["id"] for c in pending.json()["courses"])

    # 通过审核
    approved = client.patch(
        f"/api/admin/courses/{course['id']}",
        json={"status": "approved"},
        headers=admin_headers,
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "approved"

    public_after = client.get("/api/bootstrap", headers=anon["headers"]).json()
    assert any(c["id"] == course["id"] for c in public_after["courses"])
    assert public_after["stats"]["approvedCourses"] == 21


def test_create_review_reply_and_moderate(client: TestClient, anon, admin_headers):
    bootstrap = client.get("/api/bootstrap", headers=anon["headers"]).json()
    course_id = bootstrap["courses"][0]["id"]
    before_reviews = bootstrap["stats"]["approvedReviews"]

    payload = {
        "text": "这是一条用于接口测试的评价，内容足够十个字。",
        "dims": {"diff": 2, "load": 2, "exam": 1, "gain": 4, "fun": 5},
        "tags": ["轻松有趣"],
    }
    created = client.post(
        f"/api/courses/{course_id}/reviews", json=payload, headers=anon["headers"]
    )
    assert created.status_code == 201, created.text
    review = created.json()
    assert review["status"] == "pending"
    assert review["dims"]["fun"] == 5
    assert review["parentId"] is None

    # 非法维度由 Pydantic 拦截
    bad = client.post(
        f"/api/courses/{course_id}/reviews",
        json={**payload, "dims": {"diff": 6, "load": 2, "exam": 1, "gain": 4, "fun": 5}},
        headers=anon["headers"],
    )
    assert bad.status_code == 422

    # 管理员通过评价
    approved = client.patch(
        f"/api/admin/reviews/{review['id']}",
        json={"status": "approved"},
        headers=admin_headers,
    )
    assert approved.status_code == 200

    public_after = client.get("/api/bootstrap", headers=anon["headers"]).json()
    assert public_after["stats"]["approvedReviews"] == before_reviews + 1

    # 顶层评价出现在课程详情
    reviews = client.get(f"/api/courses/{course_id}/reviews")
    assert reviews.status_code == 200
    assert any(r["id"] == review["id"] for r in reviews.json())

    # 回复
    reply = client.post(
        f"/api/reviews/{review['id']}/replies",
        json={"text": "补充一句，考核确实很友好。"},
        headers=anon["headers"],
    )
    assert reply.status_code == 201, reply.text
    reply_data = reply.json()
    assert reply_data["parentId"] == review["id"]
    assert reply_data["dims"] is None

    # 回复审核通过后嵌在父评价下，且不计入顶层评价数
    client.patch(
        f"/api/admin/reviews/{reply_data['id']}",
        json={"status": "approved"},
        headers=admin_headers,
    )
    reviews_after = client.get(f"/api/courses/{course_id}/reviews").json()
    parent = next(r for r in reviews_after if r["id"] == review["id"])
    assert len(parent["replies"]) == 1
    assert parent["replies"][0]["id"] == reply_data["id"]

    stats_after = client.get("/api/bootstrap", headers=anon["headers"]).json()["stats"]
    assert stats_after["approvedReviews"] == before_reviews + 1  # 回复不增加顶层评价数


def test_auth_and_moderation_guards(client: TestClient, anon, admin_headers):
    # 未登录不能建课
    assert client.post("/api/courses", json={"name": "x", "teacher": "y"}).status_code == 401

    # 普通匿名用户不能审核
    assert client.get("/api/admin/pending", headers=anon["headers"]).status_code == 403

    # 错误 token
    assert (
        client.get(
            "/api/admin/pending",
            headers={"Authorization": "Bearer wrong-token"},
        ).status_code
        == 401
    )

    # 不存在的课程不能评价
    assert (
        client.post(
            "/api/courses/999999/reviews",
            json={
                "text": "这条评价用于测试不存在的课程。",
                "dims": {"diff": 1, "load": 1, "exam": 1, "gain": 1, "fun": 1},
            },
            headers=anon["headers"],
        ).status_code
        == 404
    )


def test_register_login_profile_logout(client: TestClient, admin_headers):
    client.post("/api/admin/reset", headers=admin_headers)

    username = "user" + uuid.uuid4().hex[:8]
    nickname = "测试昵称" + uuid.uuid4().hex[:4]
    register = client.post(
        "/api/auth/register",
        json={"username": username, "password": "secret123", "nickname": nickname},
    )
    assert register.status_code == 201, register.text
    registered = register.json()
    token = registered["token"]
    user_headers = {"Authorization": f"Bearer {token}"}
    assert registered["user"]["username"] == username
    assert registered["user"]["role"] == "user"
    assert registered["user"]["anonId"] == nickname

    # 用户名与昵称唯一
    assert (
        client.post(
            "/api/auth/register",
            json={"username": username, "password": "secret123", "nickname": nickname + "x"},
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/auth/register",
            json={"username": username + "b", "password": "secret123", "nickname": nickname},
        ).status_code
        == 409
    )

    # 登录态 bootstrap 能看到自己的用户名
    me = client.get("/api/bootstrap", headers=user_headers).json()
    assert me["user"]["username"] == username
    assert me["isAdmin"] is False

    # 普通账号不能进审核台接口
    assert client.get("/api/admin/pending", headers=user_headers).status_code == 403

    # 登录失败 / 成功（成功会轮换 token，旧 token 失效）
    assert (
        client.post(
            "/api/auth/login",
            json={"username": username, "password": "wrong-password"},
        ).status_code
        == 401
    )
    login = client.post(
        "/api/auth/login",
        json={"username": username, "password": "secret123"},
    )
    assert login.status_code == 200
    new_headers = {"Authorization": f"Bearer {login.json()['token']}"}
    assert client.get("/api/bootstrap", headers=user_headers).status_code == 401
    assert client.get("/api/bootstrap", headers=new_headers).status_code == 200

    # 修改昵称与密码
    new_nickname = "新昵称" + uuid.uuid4().hex[:4]
    updated = client.patch(
        "/api/auth/me",
        json={"nickname": new_nickname, "password": "newsecret456"},
        headers=new_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["anonId"] == new_nickname

    # 退出后旧 token 失效；新密码可登录
    assert client.post("/api/auth/logout", headers=new_headers).status_code == 200
    assert client.get("/api/bootstrap", headers=new_headers).status_code == 401
    assert (
        client.post(
            "/api/auth/login",
            json={"username": username, "password": "secret123"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"username": username, "password": "newsecret456"},
        ).status_code
        == 200
    )

    # 管理员账号能进入审核接口
    assert client.get("/api/admin/pending", headers=admin_headers).status_code == 200


def test_update_anon_id(client: TestClient, anon):
    new_name = "测试昵称#" + uuid.uuid4().hex[:4].upper()
    response = client.patch(
        "/api/users/me", json={"anonId": new_name}, headers=anon["headers"]
    )
    assert response.status_code == 200
    assert response.json()["anonId"] == new_name

    bootstrap = client.get("/api/bootstrap", headers=anon["headers"]).json()
    assert bootstrap["user"]["anonId"] == new_name


def test_reset_restores_seed(client: TestClient, anon, admin_headers):
    reset = client.post("/api/admin/reset", headers=admin_headers)
    assert reset.status_code == 200

    # 重置后旧匿名 token 失效
    assert client.get("/api/bootstrap", headers=anon["headers"]).status_code == 401

    new_user = client.post("/api/users/anonymous").json()
    headers = {"Authorization": f"Bearer {new_user['token']}"}
    data = client.get("/api/bootstrap", headers=headers).json()
    assert data["stats"] == {"approvedCourses": 20, "approvedReviews": 10, "pending": 0}
    assert len(data["courses"]) == 20
    assert len(data["reviews"]) == 10

"""FastAPI 入口：/api/* + 前端静态文件。"""
from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .db import Base, SessionLocal, engine
from .routers import admin, auth, bootstrap, courses, reviews, users
from .seed import seed_database

# course-v0.4/ 目录（app/main.py 的上三级）
WEB_DIR = Path(__file__).resolve().parents[2]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="课程介绍与选择共创平台 API",
    description="课程目录、五维评价、匿名用户、人工审核与 AI 咨询演示后端。",
    version="0.5.1",
    lifespan=lifespan,
)

for module in (users, auth, courses, reviews, admin, bootstrap):
    app.include_router(module.router, prefix="/api")

# 只挂载前端需要的静态目录，不整体暴露项目根目录
app.mount("/css", StaticFiles(directory=WEB_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=WEB_DIR / "js"), name="js")


@app.get("/api/health", tags=["meta"])
def health():
    return {"ok": True, "service": "coursehub", "version": app.version}


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(WEB_DIR / "index.html")


@app.get("/index.html", include_in_schema=False)
def index_html():
    return FileResponse(WEB_DIR / "index.html")


@app.get("/pages.html", include_in_schema=False)
def pages_html():
    return FileResponse(WEB_DIR / "pages.html")


@app.get("/favicon.svg", include_in_schema=False)
def favicon():
    return FileResponse(WEB_DIR / "favicon.svg", media_type="image/svg+xml")

# 课程介绍与选择共创平台 · v0.5.1

一个面向校园选课场景的产品原型：同学可以匿名查看、搜索和分享课程评价，平台把评价整理成五维评分、雷达图和 AI 总结，并提供 AI 选课咨询。

项目采用 **原生 HTML/CSS/JavaScript + FastAPI + SQLite**，不依赖前端构建工具。课程、评价、用户存储在本地 SQL 数据库中；聊天记录、AI 缓存和大模型 Key 仍保存在浏览器本地。

---

## 快速开始

### 方式一：一键启动（Windows）

双击 `启动.bat`：

1. 首次运行会创建 `server/.venv`；优先从 `server/wheels` **离线安装依赖**，不需要访问 PyPI；如果 Python 版本/平台不匹配，会自动回退为在线安装；
2. 启动 FastAPI 后端（默认 8010 端口）；
3. 自动打开 <http://localhost:8010/index.html>。

### 方式二：手动启动

```bash
cd server
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```

然后访问：

- 前端：<http://localhost:8010/index.html>
- API 文档：<http://localhost:8010/docs>
- 健康检查：<http://localhost:8010/api/health>

管理员演示账号：`admin` / `123456`。正式部署前请通过环境变量 `ADMIN_USERNAME`、`ADMIN_PASSWORD` 修改。

> 本项目需要后端进程，不能直接作为纯静态页面部署到 GitHub Pages。

---

### 离线依赖（自托管 wheels）

`server/wheels/` 内置了后端依赖的 wheel 包，首次运行会优先从这里离线安装，适合校园网或访问 PyPI 较慢的环境。

- 适用环境：Windows x64 + Python 3.12
- Python 版本或平台不匹配时，`启动.bat` 会自动回退为在线安装
- 更换 Python 版本后，可删除 `server/wheels/` 并重新生成：

```bash
cd server
python -m pip download -r requirements.txt -d wheels --only-binary=:all:
```

---

## 已实现功能

- **课程广场与口语化搜索**：支持“高数”“给分好的选修课”等说法，自动做同义词和需求词扩展。
- **课程详情**：课程信息、五维雷达图、维度均分、课程评价、评价回复。
- **五维评分**：课程难度、作业负担、考核严格、实用收获、趣味互动，均为 1–5 分。
- **AI 课程总结**：根据已审核评价生成总体总结、优点、注意点、适合人群、关键词。
- **AI 选课咨询**：用自然语言描述需求，推荐最多 3 门课，给出匹配度、理由和追问建议。
- **内容共建**：匿名或登录用户都可以新建课程、写评价、回复评价。
- **人工审核**：新课程和评价先进入待审核状态，管理员通过后才公开。
- **账号系统**：匿名浏览、注册、登录、退出、修改昵称和密码。
- **管理员权限**：只有 `role=admin` 的账号可以进入审核台和配置 AI 模型。
- **离线兜底**：未配置大模型或调用失败时，自动使用本地规则，并在界面标注来源。

---

## 技术架构

```text
浏览器（HTML / CSS / 原生 JavaScript）
        │  fetch /api/*
        ▼
FastAPI 后端（登录、课程、评价、审核、统计）
        │  SQLAlchemy
        ▼
SQLite 数据库（users / courses / reviews）
        │
        ├── OpenAI 兼容大模型（课程总结、选课咨询）
        └── 本地规则（搜索理解、离线总结、离线推荐）
```

- 前端不使用 React/Vue，没有构建步骤，方便调试和二次开发。
- 后端使用 FastAPI，自动生成 Swagger 文档。
- 默认使用 SQLite；设置 `DATABASE_URL` 可以切换到 PostgreSQL。
- 前端、API、静态文件由同一个 FastAPI 进程提供，避免跨域和两个启动脚本。

---

## 目录结构

```text
course-v0.5.1/
├── index.html                  首页（课程广场）
├── pages.html                  子页面容器（详情 / 咨询 / 审核）
├── css/
│   └── style.css               全部样式
├── js/
│   ├── config.js               维度、类别、标签、模型预设、token 上限
│   ├── http.js                 后端 API 请求、登录 token 管理
│   ├── seed.js                 离线兜底课程/评价数据
│   ├── data.js                 数据加载、写操作、离线兜底
│   ├── api.js                  大模型 OpenAI 兼容接口
│   ├── ai.js                   AI 总结 / 搜索 / 咨询 + 离线规则
│   ├── ui.js                   顶栏、页脚、弹窗、登录/账号设置、雷达图
│   ├── home.js                 首页逻辑
│   └── pages.js                详情 / 咨询 / 审核逻辑
├── server/
│   ├── app/
│   │   ├── main.py             FastAPI 入口 + 静态文件
│   │   ├── db.py               数据库连接与会话
│   │   ├── models.py           User / Course / Review
│   │   ├── schemas.py          请求与响应格式
│   │   ├── auth.py             密码哈希、token、匿名身份、管理员校验
│   │   ├── seed.py             种子数据与重置
│   │   ├── serializers.py      序列化与 SQL 聚合
│   │   └── routers/            auth / users / courses / reviews / admin / bootstrap
│   ├── tests/test_api.py       后端接口测试
│   ├── seed_data.json          公开课程指南整理的数据
│   ├── requirements.txt        Python 依赖
│   └── data/coursehub.db       运行时生成的 SQLite 数据库
├── 启动.bat
└── README.md
```

---

## 数据库设计

一个 SQLite 数据库、三张核心表：

### users

| 字段 | 说明 |
| --- | --- |
| `id` | 自增主键 |
| `anon_id` | 展示昵称，唯一 |
| `username` | 登录用户名，唯一；匿名用户为 NULL |
| `password_hash` | PBKDF2-SHA256 密码哈希；匿名用户为 NULL |
| `token_hash` | 当前会话 token 的 SHA-256 |
| `role` | `user` / `admin` |
| `created_at` / `last_seen_at` | 创建/最近访问时间 |

### courses

| 字段 | 说明 |
| --- | --- |
| `id` | 自增主键 |
| `name` / `teacher` / `category` | 课程名、教师、类别 |
| `credit` / `intro` / `tags` | 学分、简介、标签（JSON） |
| `status` | `pending` / `approved` / `rejected` |
| `created_by_id` | 提交者 |
| `created_at` / `updated_at` | 时间 |
| `moderated_by_id` / `moderated_at` | 审核记录 |

约束：`UNIQUE(name, teacher)`，防止重复建课。

### reviews

| 字段 | 说明 |
| --- | --- |
| `id` | 自增主键 |
| `course_id` | 对应课程（板块），外键 → courses |
| `user_id` | 作者，外键 → users |
| `parent_id` | 回复自；NULL 为顶层评价 |
| `content` | 正文 |
| `dim_diff` / `dim_load` / `dim_exam` / `dim_gain` / `dim_fun` | 五维评分 1–5；回复为 NULL |
| `tags` | 标签（JSON） |
| `status` | `pending` / `approved` / `rejected` |
| `created_at` / `updated_at` | 时间 |
| `moderated_by_id` / `moderated_at` | 审核记录 |

约束与索引：

- 五维 `CHECK 1..5`；顶层评价必填，回复为 NULL。
- `INDEX(course_id, status)`、`INDEX(parent_id)`、`INDEX(status, created_at)`、`INDEX(user_id)`。
- 聚合只统计 `parent_id IS NULL AND status='approved'`，回复不污染平均分和雷达图。

---

## API

统一前缀 `/api`，完整文档见 `/docs`。

### 账号

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/auth/register` | 注册并自动登录 |
| POST | `/auth/login` | 用户名 + 密码登录 |
| POST | `/auth/logout` | 退出并轮换 token |
| GET | `/auth/me` | 当前账号 |
| PATCH | `/auth/me` | 修改昵称 / 密码 |

### 公共 / 匿名用户

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/users/anonymous` | 创建匿名用户，返回 token |
| GET | `/users/me` | 当前用户 |
| PATCH | `/users/me` | 更换匿名昵称 |
| GET | `/bootstrap` | 一次返回当前用户 + 课程 + 评价 + 统计 |
| GET | `/courses/{id}` | 课程详情 + 五维均值 + 全校均值 |
| GET | `/courses/{id}/reviews` | 顶层评价 + 嵌套回复 |
| POST | `/courses` | 新建课程（强制 pending） |
| POST | `/courses/{id}/reviews` | 写评价（五维必填，强制 pending） |
| POST | `/reviews/{id}/replies` | 回复评价（强制 pending） |
| GET | `/health` | 健康检查 |

### 管理员

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/pending` | 待审课程 + 待审评价 |
| PATCH | `/admin/courses/{id}` | 通过 / 驳回课程 |
| PATCH | `/admin/reviews/{id}` | 通过 / 驳回评价 |
| GET | `/admin/stats` | 按状态分组统计 |
| POST | `/admin/reset` | 清空并重新灌种子数据 |

关键原则：

- 客户端不能决定 `id`、`status`、`created_at`、`anon_id`，全部由服务端赋值。
- 匿名用户和普通账号只能提交 `pending`；管理接口要求 `role=admin` 的 Bearer token。
- `/bootstrap` 返回的数据结构直接对应前端 `S.courses` / `S.reviews`，渲染函数保持同步。

---

## AI 接入

右上角「⚙ AI 设置」可以配置任意 **OpenAI 兼容** 接口：

| 服务商 | Base URL | 模型示例 |
| --- | --- | --- |
| DeepSeek（推荐） | `https://api.deepseek.com` | `deepseek-chat` |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `deepseek-ai/DeepSeek-V3` |
| 通义千问（兼容模式） | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Moonshot（Kimi） | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| 本机 Ollama | `http://localhost:11434/v1` | `deepseek-r1:14b` |

- 未配置 Key、调用失败或超时时，自动回退为**离线规则**，界面会标注「离线规则生成」。
- 输出 token 上限集中在 `js/config.js`：

```js
const LLM_MAX_TOKENS = { summary: 1000, consult: 1200, test: 16 };
```

- API Key 只保存在本机浏览器 `localStorage`，输入框为密文显示；正式上线建议改为服务端代理。

---

## 本地数据

| Key | 内容 |
| --- | --- |
| `coursehub_token_v1` | 当前会话 token（匿名或登录账号） |
| `coursehub_chats_v1` | 聊天记录 |
| `coursehub_ai_cache_v1` | AI 总结缓存 |
| `coursehub_llm_cfg_v1` | 模型地址、模型名、API Key |

课程、评价、用户不在浏览器 localStorage，而在 `server/data/coursehub.db`。

页脚「重置演示数据」会重置数据库并清空本地聊天/AI 缓存；需要管理员账号。

---

## 测试

```bash
cd server
.venv\Scripts\python -m pytest -q
```

当前测试覆盖：

- 健康检查；
- 匿名用户 bootstrap；
- 建课、重复课程 409；
- 写评价、非法维度 422；
- 回复父子关系；
- 注册、登录、退出、修改昵称/密码；
- 普通账号访问审核接口 403；
- 管理员审核；
- 重置种子数据。

测试结果：**10 passed**。

---

## 数据来源与说明

- 课程名称与部分信息来自两个杭电公开仓库：
  - [HDU-Digital-Media-Technology](https://github.com/liangzilixueha/HDU-Digital-Media-Technology)
  - [HDU-Experience](https://github.com/FengGuanxi/HDU-Experience)
- 评价内容根据公开课程指南/经验文档**改写整理**，没有逐字复制；五维评分是整理时根据文字描述做的估计，不是原作者的原始打分。
- 学分、类别、教师等字段为整理时的估计，具体以学校教务系统为准。
- 两个仓库目前没有看到明确的开源许可证，当前仅用于课程演示；正式发布前请确认授权，或替换为自行收集并取得授权的评价数据。
- 当前种子数据：20 门已审核课程、10 条已审核评价、1 门待审课程、1 条待审评价。

---

## 已知限制

- 登录是单会话 token：同一账号在新设备登录会让旧 token 失效；正式版可加 `sessions` 表支持多设备。
- 管理员账号是 `role=admin` 的普通用户记录，账号密码为演示级配置；正式上线应使用 HTTPS + JWT/OAuth + 邮箱/学号验证。
- SQLite 适合单机演示；多人并发/公网部署建议切换 PostgreSQL。
- 匿名身份是“设备级”而非“学号级”，无法严格保证一人一评。
- 聊天记录和 AI 缓存不跨设备同步。

# 课程介绍与选择共创平台 · v0.4（多文件版）

一个面向校园选课场景的产品原型：同学匿名上传课程评价，平台汇总成多维评分与 AI 总结，并提供 AI 选课咨询。数据只存在浏览器本地，适合比赛演示。

本项目由 v0.3 单文件 Demo 拆分而来，页面、样式、数据、API、AI 逻辑分别独立，便于团队分工维护。

---

## 快速开始

**方式一：一键启动（Windows）**

双击 `启动.bat`，脚本会在本地 8010 端口启动一个静态服务器并打开浏览器。

**方式二：命令行**

```bash
cd course-v0.4
python -m http.server 8010
```

然后访问 <http://localhost:8010/index.html>。

> 直接双击 `index.html` 也能打开，但推荐用本地服务器，行为更接近真实网站，也避免部分浏览器对 `file://` 的限制。

---

## 页面结构

| 页面 | 地址 | 说明 |
| --- | --- | --- |
| 课程广场（首页） | `index.html` | Hero 欢迎区、搜索、课程卡片、新建课程 |
| 课程详情 | `pages.html?course=c1` | 课程信息、AI 总结、雷达图、同学评价、写评价 |
| AI 选课咨询 | `pages.html?view=chat` | 多轮对话、课程推荐卡片、快捷追问 |
| 审核台 | `pages.html?view=admin` | 模拟管理员审核课程与评价 |
| 带问题进入咨询 | `pages.html?view=chat&q=高数` | 从首页「问 AI」跳转时自动预填问题 |

页面之间是真实跳转；聊天记录、审核状态、AI 总结缓存都保存在 `localStorage`，来回切页不会丢。

---

## 目录结构

```
course-v0.4/
├── index.html              首页（课程广场）
├── pages.html              子页面容器（详情 / 咨询 / 审核）
├── css/
│   └── style.css           全部样式
├── js/
│   ├── config.js           常量与工具：维度、类别、标签、模型预设、token 上限
│   ├── data.js             种子数据、匿名身份、localStorage 读写
│   ├── api.js              大模型 API 调用（单独拆出，方便调整）
│   ├── ai.js               AI 业务层：总结 / 搜索 / 咨询 + 离线规则
│   ├── ui.js               共享 UI：顶栏、页脚、弹窗、Toast、雷达图、AI 设置
│   ├── home.js             首页逻辑
│   └── pages.js            子页面逻辑（详情 / 咨询 / 审核）
├── README.md
└── 启动.bat
```

脚本按依赖顺序加载：`config → data → api → ai → ui → 页面脚本`。没有构建步骤，改完刷新即可。

---

## 各文件改什么

| 想改什么 | 改哪里 |
| --- | --- |
| 评分类别、维度、标签、匿名昵称词库 | `js/config.js` |
| 大模型服务商预设、token 上限 | `js/config.js` |
| 内置演示课程 / 评价 | `js/data.js` 的 `seedData()` |
| API 的请求方式、超时、重试 | `js/api.js` 的 `callLLM()` |
| 总结 / 咨询的 Prompt | `js/ai.js` |
| 离线推荐逻辑 | `js/ai.js` 的 `localConsultReply()` |
| 首页布局与搜索交互 | `js/home.js` |
| 详情页、聊天、审核台 | `js/pages.js` |
| 整体配色与组件样式 | `css/style.css` |

---

## AI 接入

右上角「⚙ AI 设置」可填任意 **OpenAI 兼容** 接口：

- DeepSeek（推荐）：`https://api.deepseek.com` + `deepseek-chat`
- 硅基流动：`https://api.siliconflow.cn/v1` + `deepseek-ai/DeepSeek-V3`
- 通义千问兼容模式：`https://dashscope.aliyuncs.com/compatible-mode/v1` + `qwen-plus`
- Moonshot：`https://api.moonshot.cn/v1` + `moonshot-v1-8k`
- 本机 Ollama：`http://localhost:11434/v1` + 任意模型名，Key 随便填

未配置或调用失败时自动回退为**离线规则**，界面会明确标注「离线规则生成」，不会假装是模型输出。

### 输出 token 上限

在 `js/config.js` 中集中配置：

```js
const LLM_MAX_TOKENS = { summary: 1000, consult: 1200, test: 16 };
```

- 课程总结需要完整 JSON（约 200–300 tokens），1000 留足余量防截断；
- 咨询回答含文本 + 推荐卡片，1200 足够；
- 连接测试只需回「你好」，16 足够。

### 安全说明

- API Key 只保存在本机浏览器 `localStorage`，输入框为密文显示；
- 请求由浏览器直接发往所填平台，换电脑需重新填一次 Key；
- 不要公开分享含 Key 的截图或配置；
- 正式上线时应改为服务端代理，避免 Key 暴露在浏览器。

---

## 本地数据

| Key | 内容 |
| --- | --- |
| `coursehub_demo_v1` | 课程、评价、聊天记录、AI 缓存 |
| `coursehub_llm_cfg_v1` | 模型地址、模型名、API Key |

页脚「重置演示数据」只清空业务数据，不会清除 AI 配置。

---

## 与 v0.3 的关系

- `course-v0.3/index-v0.3-api.html` 是单文件版本，功能完整、方便直接分发；
- `course-v0.4/` 是拆分版本，逻辑相同，更适合持续开发和团队协作；
- 两个版本使用相同的 localStorage key，因此在同一域名/端口下数据互通；不同端口则各自独立。

---

## 演示建议

1. 首页搜索「高数」，展示口语化搜索与同义词理解；
2. 打开《电影鉴赏》详情，展示 AI 总结、雷达图、真实评价；
3. 去「写评价」提交一条，再到审核台通过，回到首页看评价数变化；
4. 在 AI 咨询里问「推荐几门轻松有趣的通识课」，展示推荐卡片与快捷追问；
5. 最后打开「AI 设置」说明云端接入与离线回退双保险。

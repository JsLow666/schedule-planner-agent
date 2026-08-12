# Schedulo — AI Schedule Planner Agent

> 告别群聊投票，让 AI 帮你搞定所有人的会议时间。

Schedulo 是一个 AI 驱动的会议调度平台，使用 Google Gemini 分析团队成员的日程，自动找出最优会议时间，并根据参与者的角色权重智能判断是否需要重新调度。

---

## 目录

- [核心功能](#核心功能)
- [技术栈](#技术栈)
- [系统架构](#系统架构)
- [快速开始](#快速开始)
- [环境配置](#环境配置)
- [角色权重系统](#角色权重系统)
- [Mock 演示数据](#mock-演示数据)
- [API 文档](#api-文档)
- [项目结构](#项目结构)

---

## 核心功能

### Phase 1 — MVP

| 功能 | 说明 |
|------|------|
| **一键 AI 调度** | 点击 "Schedule Meeting"，Gemini 自动分析所有人空闲时间，给出 Top 3 推荐时间段并附带理由 |
| **智能权重系统** | Client / Manager 缺席 → 自动重新调度；普通员工缺席 → 会议照常进行 |
| **Google Calendar 同步** | 通过 OAuth 读取真实用户的 Google Calendar，实时获取忙闲状态 |
| **Gmail 自动通知** | 会议邀请、时间变更、缺席通知均由 Gemini 生成文案并通过 Gmail 发送 |
| **WebSocket 实时推送** | 会议状态变更、冲突处理结果即时推送到前端 |
| **冲突上报** | 参与者临时无法出席时，系统根据权重自动决策并通知所有人 |

### Phase 2 — 智能化

| 功能 | 说明 |
|------|------|
| **自然语言调度** | 输入"下周找 Alice 和 Bob 开一小时产品会"，Gemini 自动解析并安排 |
| **会议摘要生成** | 会议结束后输入纪要，AI 自动生成摘要和 Action Items 并发送给所有参与者 |
| **团队健康度分析** | 本周会议时长统计、人均会议占比、No Meeting Zone 设置 |

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + Vite + TypeScript |
| UI 样式 | Tailwind CSS |
| 日历组件 | FullCalendar |
| 状态管理 | Zustand |
| HTTP 客户端 | Axios |
| 后端 | Python 3.11+ + FastAPI + Uvicorn |
| 数据库 | SQLite + SQLAlchemy (async) + aiosqlite |
| AI | Google Gemini API (`gemini-2.5-flash`) |
| 日历集成 | Google Calendar API |
| 邮件集成 | Gmail API |
| 认证 | Google OAuth 2.0 + JWT |
| 实时通信 | WebSocket |

---

## 系统架构

```
用户点击 "Schedule Meeting"
        │
        ▼
  FastAPI 后端
        │
        ├── Google Calendar API → 获取真实用户忙闲时间
        ├── Mock 数据          → 获取虚拟成员忙闲时间
        │
        ▼
  AI 调度引擎 (Gemini)
        │
        ├── 分析所有时间段，生成 Top 3 推荐
        ├── 说明每个推荐时间的理由
        │
        ▼
  创建 Google Calendar 事件
        │
        ├── Gmail 发送邀请邮件（Gemini 生成文案）
        └── WebSocket 推送实时通知到前端

─────────────────────────────────────────
参与者上报冲突
        │
        ▼
  权重判断引擎
        │
        ├── 权重 ≥ 70 (Manager/Client) → 触发重新调度
        └── 权重 < 70 (普通员工)       → 会议照常，发缺席通知
```

---

## 快速开始

### 前置要求

- Python 3.11+
- Node.js 18+
- Google 账号（用于 OAuth 登录）
- Gemini API Key

### 1. 克隆项目

```powershell
git clone <repo-url>
cd schedule-planner-agent
```

### 2. 配置环境变量

复制并填写 `.env` 文件：

```powershell
copy backend\.env.example backend\.env
```

编辑 `backend/.env`，填入所有必要的 key（详见[环境配置](#环境配置)）。

### 3. 启动后端

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

后端地址：http://localhost:8000  
API 文档：http://localhost:8000/docs

### 4. 启动前端

```powershell
cd frontend
npm install
npm run dev
```

前端地址：http://localhost:5173

### 5. 登录

打开 http://localhost:5173，点击 **Sign in with Google**，授权后即可开始使用。

---

## 环境配置

编辑 `backend/.env`：

```env
# ── Gemini AI ──────────────────────────────
GEMINI_API_KEY=your_gemini_api_key
# 获取地址：https://aistudio.google.com/apikey

# ── Google OAuth ───────────────────────────
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback

# ── JWT ────────────────────────────────────
SECRET_KEY=your_random_secret_key_here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=10080

# ── App ────────────────────────────────────
APP_URL=http://localhost:5173
DEBUG=true
```

### Google Cloud Console 设置步骤

1. 前往 [Google Cloud Console](https://console.cloud.google.com) → 创建新项目
2. 启用以下 API：
   - **Google Calendar API**
   - **Gmail API**
   - **People API**
3. 前往「API 和服务」→「凭据」→「创建凭据」→「OAuth 2.0 客户端 ID」
   - 应用类型选 **Web 应用程序**
   - 授权重定向 URI 添加：`http://localhost:8000/api/auth/google/callback`
4. 前往「OAuth 同意屏幕」→「测试用户」→ 添加你的 Gmail 地址
5. 复制 Client ID 和 Client Secret 填入 `.env`

---

## 角色权重系统

系统根据参与者的角色权重决定冲突处理策略：

| 角色 | 权重 | 冲突处理 |
|------|------|---------|
| Client（客户） | 100 | 强制重新调度 |
| CEO | 95 | 强制重新调度 |
| Manager（经理） | 80 | 强制重新调度 |
| Lead（组长） | 60 | 建议重新调度 |
| Senior（高级员工） | 40 | 会议照常 |
| Employee（普通员工） | 20 | 会议照常 |
| Intern（实习生） | 10 | 会议照常 |

> **阈值**：权重 ≥ 70 时触发重新调度。可在设置页面调整各角色权重和阈值。

---

## Mock 演示数据

为支持单人演示，系统预置了以下虚拟团队成员（无需真实 Google 账号）：

| 姓名 | 角色 | 权重 | 预设忙碌时间 |
|------|------|------|-------------|
| Sarah Chen | Manager | 80 | 周一全天、每天 09:00–10:00 |
| David Lim | Senior Dev | 40 | 周二下午、周四上午 |
| Emily Wong | Designer | 20 | 周三 14:00–16:00 |
| Michael Tan | Intern | 10 | 灵活 |
| TechCo Client | Client | 100 | 仅周五上午有空 |

演示者自己的 Google Calendar 会被实时读取，其余成员使用 Mock 数据。调度引擎会将两者合并分析，完整模拟多人协调场景。

---

## API 文档

启动后端后访问 http://localhost:8000/docs 查看完整的 Swagger 文档。

主要端点：

```
POST   /api/auth/google/login          # Google OAuth 登录
GET    /api/auth/google/callback       # OAuth 回调

GET    /api/meetings                   # 获取会议列表
POST   /api/meetings/schedule          # AI 一键调度会议
POST   /api/meetings/{id}/conflict     # 上报冲突
PUT    /api/meetings/{id}              # 更新会议

GET    /api/users/me                   # 获取当前用户
GET    /api/users/team                 # 获取团队成员列表（含 Mock）

GET    /api/schedules                  # 获取个人日程
POST   /api/schedules                  # 添加日程块

WS     /ws/{user_id}                   # WebSocket 实时连接
```

---

## 项目结构

```
schedule-planner-agent/
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI 入口 + lifespan
│   │   ├── config.py             # 环境变量 + Mock 成员配置
│   │   ├── database.py           # SQLite async 连接 + 自动迁移
│   │   ├── models/
│   │   │   ├── user.py           # User 表
│   │   │   └── meeting.py        # Meeting, MeetingParticipant, ScheduleBlock, Notification 表
│   │   ├── schemas/
│   │   │   ├── user.py           # 用户 Pydantic 模型
│   │   │   └── meeting.py        # 会议 Pydantic 模型
│   │   ├── api/
│   │   │   ├── auth.py           # Google OAuth + JWT
│   │   │   ├── deps.py           # JWT 认证依赖
│   │   │   ├── users.py          # 用户管理接口
│   │   │   ├── meetings.py       # 会议 CRUD + 调度触发
│   │   │   ├── schedules.py      # 个人日程管理
│   │   │   └── ws.py             # WebSocket 连接管理
│   │   ├── agent/
│   │   │   ├── gemini_assistant.py   # Gemini API 封装
│   │   │   ├── scheduler.py          # 时间分析 + 最优时间算法
│   │   │   └── conflict_resolver.py  # 权重判断 + 冲突处理
│   │   └── services/
│   │       ├── calendar_service.py   # Google Calendar 读写
│   │       └── gmail_service.py      # Gmail 发送
│   ├── .env                      # 环境变量（不提交到 Git）
│   ├── requirements.txt
│   └── run.py                    # 启动入口
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # 路由 + WebSocket 初始化
│   │   ├── main.tsx              # React 入口
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx         # Google 登录页
│   │   │   ├── AuthCallbackPage.tsx  # OAuth 回调处理
│   │   │   ├── DashboardPage.tsx     # 主仪表盘
│   │   │   ├── CalendarPage.tsx      # 个人日历（FullCalendar）
│   │   │   ├── MeetingsPage.tsx      # 会议管理列表
│   │   │   ├── TeamPage.tsx          # 团队忙闲总览
│   │   │   └── SettingsPage.tsx      # 设置（角色权重配置）
│   │   ├── components/
│   │   │   ├── Layout.tsx                        # 侧边栏布局
│   │   │   ├── Meeting/
│   │   │   │   ├── ScheduleMeetingModal.tsx      # AI 调度弹窗
│   │   │   │   └── ConflictModal.tsx             # 冲突上报弹窗
│   │   │   └── Notifications/
│   │   │       └── NotificationPanel.tsx         # 实时通知面板
│   │   ├── store/
│   │   │   ├── authStore.ts      # 用户认证状态
│   │   │   └── meetingStore.ts   # 会议数据状态
│   │   ├── api/
│   │   │   └── client.ts         # Axios 封装 + 拦截器
│   │   └── types/
│   │       └── index.ts          # TypeScript 类型定义
│   ├── package.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

## 开发说明

- 修改后端代码后，Uvicorn 会自动热重载（`--reload` 模式）
- 数据库文件 `schedule_planner.db` 在首次启动时自动创建，新增字段会自动迁移，无需手动操作
- Mock 成员数据在 `backend/app/config.py` 的 `MOCK_MEMBERS` 中定义，可自由修改

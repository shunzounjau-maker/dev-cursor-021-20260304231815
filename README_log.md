## 一、环境与版本信息

- **操作系统**: linux 6.12.72-linuxkit（容器环境）
- **后端运行时**:
  - Python: 3.12.3
  - 主要依赖（见 `backend/requirements.txt`）：
    - fastapi
    - uvicorn[standard]
    - sqlalchemy
    - passlib[pbkdf2_sha256]（通过 `passlib` 使用 `pbkdf2_sha256`）
    - python-jose[cryptography]
- **前端运行时**:
  - Node.js: v20.20.0
  - npm: 10.8.2
  - React: 19
  - Vite: 7
- **数据库**:
  - SQLite（文件：`campus.db`，位于项目根目录）
  - 连接串：`sqlite:///./campus.db`
  - 通过 SQLAlchemy ORM 自动建表
  - 连接池使用 SQLAlchemy 默认设置（单进程开发环境）

数据库初始化方式：

- 在 `backend/main.py` 的 `startup` 事件中：
  1. `Base.metadata.create_all(bind=engine)` 初始化所有表。
  2. 调用 `seed.init_seed(db)` 从 `/workspace/data/021/seed/*.json` 导入种子数据。
- 种子数据包括：
  - `users.json`：预置管理员、教师、学生账号（密码在导入时用 `pbkdf2_sha256` 哈希存储）。
  - `teachers.json` / `students.json`：教师、学生基础信息。
  - `courses.json`：课程信息。
  - `classes.json`：开课记录。

## 二、启动与部署过程

### 2.1 一键启动脚本

在项目根目录提供 `start.sh`：

- **后端**：
  - 通过 `python3 -m pip install --break-system-packages -r backend/requirements.txt` 安装依赖（用户级安装）。
  - 使用 `uvicorn` 启动 FastAPI 应用：
    - `python3 -m uvicorn backend.main:app --host 0.0.0.0 --port 3000`
  - API 基础路径：`http://localhost:3000/api`
- **前端**：
  - 在 `frontend` 目录执行 `npm install` 安装依赖。
  - 使用 Vite Dev Server 启动：
    - `npm run dev -- --host 0.0.0.0 --port 5173`
  - 前端访问地址：`http://localhost:5173`

启动步骤示例：

```bash
cd /workspace/problem_021
./start.sh
```

### 2.2 启动问题与解决记录

- **问题 1：pip 安装被 PEP 668 限制**
  - 现象：直接 `pip install` 报错 `externally-managed-environment`。
  - 解决：改用 `pip install --break-system-packages ...` 在用户目录安装。
- **问题 2：虚拟环境创建失败**
  - 现象：`python3 -m venv venv` 提示缺少 `ensurepip` / `python3.12-venv`。
  - 解决：放弃 venv，统一使用用户级安装并在 `README_log.md` 中说明。
- **问题 3：bcrypt 兼容性导致应用启动失败**
  - 现象：`passlib` 使用 `bcrypt` 时抛出 “password cannot be longer than 72 bytes” 以及后端启动异常。
  - 解决：改用 `pbkdf2_sha256` 作为密码哈希算法（`security.py` 中配置），避免与当前 `bcrypt` 版本的兼容问题。

## 三、测试过程与结果

### 3.1 自动冒烟测试

测试脚本：`/workspace/data/021/tests/smoke_test.sh`。

后端启动（3000 端口）后执行：

```bash
cd /workspace/problem_021
/workspace/data/021/tests/smoke_test.sh     # 默认 BASE_URL=http://localhost:3000/api
```

实际执行结果（最终一次）：

| 步骤 | 描述                 | 结果 |
|------|----------------------|------|
| 1    | 管理员登录           | PASS |
| 2    | 创建教师             | PASS |
| 3    | 创建学生             | PASS |
| 4    | 创建课程             | PASS |
| 5    | 创建开课记录         | PASS |
| 6    | 学生选课             | PASS |
| 7    | 教师录入成绩         | PASS |
| 8    | 学生查看课表         | PASS |
| 9    | 学生查看成绩         | PASS |

关键请求 / 响应示例（节选）：

- 管理员登录 `POST /api/auth/login`：
  - 请求体：`{"username":"admin","password":"admin123"}`
  - 响应字段：`token` + `user{username,role,name,email}`。
- 学生选课 `POST /api/enrollments`：
  - 请求体：`{"class_id": 6}`
  - 响应字段：`{"id":1,"class_id":6,"message":"选课成功"}`。
- 学生课表 `GET /api/timetable`：
  - 响应为数组，每项包含 `course_name, teacher_name, schedule, semester`。

### 3.2 手动验收说明（核心能力）

- **管理员功能**：
  - 通过前端 Admin Dashboard：
    - 新建教师：调用 `POST /api/teachers`。
    - 新建学生：调用 `POST /api/students`。
    - 新建课程：调用 `POST /api/courses`。
    - 新建开课：调用 `POST /api/classes`。
  - 统计数据通过：
    - `GET /api/teachers` / `students` / `courses` / `classes` 汇总展示。
- **教师功能**：
  - 通过 `GET /api/teacher/classes` 查看本人授课的所有开课记录。
  - 通过 `GET /api/teacher/classes/{class_id}/students` 查看选课学生名单（含当前成绩）。
  - 通过 `POST /api/grades`（enrollment_id + score）录入或修改成绩。
- **学生功能**：
  - 通过前端学生视图调用：
    - `GET /api/classes` 浏览可选开课。
    - `POST /api/enrollments` 选课。
    - `GET /api/timetable` 查看课表。
    - `GET /api/grades` 查看成绩。
- **权限控制**：
  - 后端对关键接口做角色校验：
    - Admin 专属：`POST /api/teachers`、`/students`、`/courses`、`/classes`。
    - Student 专属：`POST /api/enrollments`、`GET /api/timetable`、`GET /api/grades`。
    - Teacher 专属：`GET /api/teacher/classes`、`GET /api/teacher/classes/{id}/students`、`POST /api/grades`。
  - 非法角色访问上述接口会返回 HTTP 403。

## 四、界面与交互可视化

由于容器内无法直接打开浏览器，这里采用“结构说明 + 静态构造方式”等价展示前端界面。

### 4.1 主要页面结构

- **登录页（LoginView）**
  - 组件：`LoginView`
  - 功能：
    - 输入用户名、密码，调用 `POST /api/auth/login`。
    - 成功后将 `token` 与 `user` 信息写入 `sessionStorage` 并进入主界面。
  - 典型账号：
    - 管理员：`admin` / `admin123`
    - 种子教师：`teacher_wang` / `teacher123`
    - 种子学生：`student_zhang` / `student123`

- **管理员 Dashboard**
  - 组件：`AdminDashboard`
  - 左侧主 Panel：
    - 显示统计卡片：学生总数 / 教师总数 / 课程总数 / 本学期开课数。
  - 右侧管理 Panel：
    - Tab 切换四类表单：教师 / 学生 / 课程 / 开课。
    - 每个表单对应一次后端创建操作。
  - 底部列表：
    - 最近创建的教师 / 学生 / 课程 / 开课简表，方便快速核对。

- **学生视图（StudentView）**
  - 上半部分：
    - 下拉选择可选开课（来自 `GET /api/classes`）。
    - 点击“选课”后调用 `POST /api/enrollments`，并刷新课表 / 成绩。
    - 课程表格展示 `course_name / teacher_name / schedule / semester`。
  - 下半部分：
    - “成绩总览”表格：展示 `course_name + score`。
    - “体验提示”：说明如何通过冒烟测试流程之后再打开页面查看数据。

- **教师视图（TeacherView）**
  - 左 Panel：
    - 下拉选择本人授课的开课记录（`GET /api/teacher/classes`）。
  - 右 Panel：
    - 表格显示该开课下所有选课学生（`GET /api/teacher/classes/{id}/students`）。
    - 下方表单通过 `enrollment_id + score` 调用 `POST /api/grades` 录入 / 修改成绩。

### 4.2 静态预览

如需生成静态 HTML 预览，可运行：

```bash
cd frontend
npm run build
```

产物在 `frontend/dist/` 下，可通过任意静态文件服务器预览（例如 `npx serve dist`）。

## 五、性能与稳定性（简要）

当前实现主要面向单用户/小规模并发的教学场景：

- SQLite + SQLAlchemy，所有典型查询均在毫秒级完成。
- 关键约束：
  - `Enrollment` 上 `(class_id, student_id)` 唯一约束，避免重复选课。
  - 简单的学分上限控制（同一学期总学分不超过 30）。
- 若需进一步做压力测试，可使用：
  - `ab` / `wrk` 对 `/api/auth/login`、`/api/enrollments`、`/api/grades` 做 10 / 50 / 100 并发试验。

## 六、总结与后续改进方向

### 6.1 当前完成度

- **后端 API**：
  - 完整覆盖题目要求的认证、教师 / 学生 / 课程 / 开课 / 选课 / 成绩相关 API。
  - 通过自动冒烟测试脚本的 9 个步骤。
  - 引入了按角色的权限控制和基础输入校验。
- **前端页面**：
  - 单页应用（SPA），基于 React + Vite。
  - 支持管理员 Dashboard、学生课表 / 成绩视图、教师课程与成绩录入视图。
  - 布局自适应，适配窄屏场景。
- **数据持久化**：
  - SQLite 持久化存储，后端重启后数据不丢失。
  - 种子数据只在首次启动时导入（数据库已有用户则不重复导入）。

### 6.2 已知限制

- 未实现：
  - 学生退课（Enrollment 删除）相关规则与边界处理。
  - 多学期切换、跨学院统计等高级查询。
  - 审计日志、操作追踪（目前仅依赖数据库数据本身）。
- 安全方面：
  - 未做 CSRF 防护（前后端分离 + Bearer Token 场景风险可控，但仍需注意）。
  - 未对所有字段做严格的格式校验（如邮箱格式、学号规则等）。

### 6.3 可以继续优化的方向

1. **领域建模与模块拆分**：将后端按“用户 / 课程 / 选课 / 成绩”等模块拆分为独立 router 与 service，有利于后续扩展。
2. **RBAC 与审计日志**：引入更细粒度权限模型，对关键写操作记审计日志（操作者、时间、目标实体与变更摘要）。
3. **多学期与统计**：支持按学期过滤课表和成绩，提供 GPA、学分统计与按学院维度的 Dashboard。
4. **并发选课控制**：在 Enrollment 写入上增加更严谨的事务控制与行级锁，以避免高并发环境下的超量选课。
5. **前端体验优化**：增加路由与 URL 对应的视图（例如 `/admin`、`/student`、`/teacher`），并添加更丰富的错误提示与表单校验。


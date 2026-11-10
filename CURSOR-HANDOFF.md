# Start 项目交接给 Cursor

交接基线：2026-11-10。当前阶段是可运行的个人本机设计 Agent，首页黑洞与输入区已完成多轮确认。下一步在现有项目上推进功能，保留已确认的视觉。

## 从哪里继续

同一台 Mac 上直接用 Cursor 打开 `/Users/macadmin/Documents/JF-Design-Agent`。这是正在使用的项目目录，原有任务保存在其 `data/` 中。不要打开 `Start素材` 中的临时预览副本当作主项目。

换电脑时从私有仓库克隆：

```sh
git clone https://github.com/tuzi0131/Start.git
cd Start
nvm use                  # 使用 nvm 时；也可自行安装 Node.js 24
npm ci
npm run build
npm test
./node_modules/.bin/codex login
npm start
```

浏览器访问 `http://127.0.0.1:4317`。`npm test` 需要本机 Chrome 和 `/usr/bin/zip`。当前已验证环境是 macOS、Node.js 24；Windows 未适配，Linux 需要配置 Chrome 路径并确认 zip 可用。

新克隆没有历史任务和登录凭据，这是预期行为。不要从其他人的环境复制认证文件。此仓库仅托管源码，不代表 Start 已部署到公网。

## 产品目前能做什么

1. 输入中文需求，或将 `.txt` / `.md` 文本追加到需求中；场景卡片可填入起始需求。
2. 通过本地 Codex CLI 调用默认模型 `gpt-6-astra`，生成单文件 React TSX 页面。
3. 检查导入白名单、esbuild 编译、真实 React/Semi 类型声明及桌面/手机首屏渲染；可修复错误最多两次。
4. 将每次生成保存为独立版本，在任务侧栏中继续修改或切换版本；预览、源码、检查与截图可查看。
5. 导出包含源码、主题、预览及已有检查证据的 ZIP。
6. 查看本地 JF Matrix 组件规范和开源 Semi API 证据。

目前不是多文件代码仓库 Agent，也没有完整 Skill 安装/执行平台、多租户后端或自动部署。资料空间和 Skill 入口的当前能力以页面提示与实际代码为准，不要把入口当成能力已完成。

Cursor 用于开发 Start；Start 运行时的模型适配器仍是本地 Codex CLI。Cursor 的 GitHub 登录、Cursor 订阅、GitHub 仓库权限与 Start 的模型登录是不同配置。真实生成会使用本机 Codex 登录账户的用量；普通首页黑洞动画和输入框流光不调用模型。

## 结构与关键文件

| 路径 | 作用 |
| --- | --- |
| `src/main.tsx` | 应用状态、任务分组/版本、API、视图切换、生成/导出入口 |
| `src/GravityVisual.tsx` | 首页按需挂载黑洞渲染器，离开时清理 |
| `src/black-hole-renderer.js` / `.d.ts` | WebGL 体积光流、镜头、HDR 光晕、交互与销毁接口 |
| `src/black-hole-home.css` | 黑洞首页布局、标题、场景卡片与静态降级偏移 |
| `src/StartComposer.tsx` / `start-composer.css` | 双层输入面板、文本导入、提交、聚焦流光 |
| `src/useStartSidebar.ts` / `start-sidebar.css` | hover 抽屉、固定模式、搜索/焦点保护与响应式 |
| `src/StartScenarios.tsx` | 四张带图标/编号的场景卡片 |
| `src/Catalog.tsx` / `Checks.tsx` | 组件证据和生成结果检查视图 |
| `src/beautiful-ui/`、`src/components/atoms/` | 当前使用的本地适配 UI 组件 |
| `server/index.mjs` | localhost Express、会话验证、任务保存与 API |
| `server/agent.mjs` / `schema.json` | Codex 执行适配器、输出结构和自动修复循环 |
| `server/compiler.mjs` / `typecheck.mjs` | 导入限制、打包和实际类型检查 |
| `server/inspection.mjs` / `inspection-worker.mjs` | 独立 Chrome 双尺寸初始渲染检查，45 秒超时 |
| `server/catalog.mjs` | 选取开源 Semi 类型声明与本地设计证据 |
| `server/export.mjs` | 导出 ZIP（目前依赖 `/usr/bin/zip`） |
| `assets/` | Figma 原始变量/组件证据、目录、生成主题和映射 |
| `public/` | 静态降级黑洞图、历史 logo、依赖许可证 |
| `vendor/beautiful-ui/` | 上游注册表/原始组件与 MIT 许可证 |
| `tests/` | 10 项自动检查，修复循环使用确定性假执行器 |
| `data/` | 本机任务与截图，不入 Git |

调用链：需求 → `/api/generate` → Codex 结构化 TSX → 导入/编译 → 类型 → Chrome 双尺寸检查 → `data/<id>.json` → sandbox iframe 预览 / ZIP 导出。服务同时只处理一个生成任务，运行状态在内存，版本数据在磁盘。

API 包括 `GET /api/status`、`GET /api/projects`、`GET /api/catalog`、`POST /api/generate`、`GET /api/export/:id`。前端从服务注入的 meta 标签取得会话令牌，API 请求需相应 `X-Session-Token`，不要为了调试删掉校验。

## 已确认的设计，不要在功能开发中回退

### 黑洞与标题

- 黑底、银白、高密度白炽上弧，外层有细丝翻涌与弦振；前景盘带较细、有弧度，向两侧延伸。衔接要平滑，不能出现两个凸起、断口或切成直线。
- 流向保持：前景左→右，后侧右→左，上弧右→顶部→左，下弧左→底部→右。入场推进和黑洞区域滚轮推拉保留。
- 用户最后明确要求：**黑洞位置不要动。** 当前两个着色器投影中心都是 `vec2(.495,.475)`，降级图片横移 `-4.4%`。调整标题时不要改这些参数。
- 标题“让想法，自成宇宙。”位于下方暗部，视觉上略压在黑洞下缘；输入框跟随标题布局。桌面标题 margin 是 `clamp(-112px,-8vw,-72px) 24px 25px`，窄屏 `-32px 18px 24px`，记录为基线而非所有尺寸的固定像素要求。
- hero 网格首行保持 `max-content`，此前自动收缩曾让高亮压住文字。没有“欢迎使用 Start”小眉题，也没有右上角调试条。
- 动效是 WebGL 视觉近似，未连接外部视频服务或 88API；不是严格的相对论/MHD 科学模拟。

### 侧栏、输入框与场景卡片

- 桌面左边保留 52px 窄导航。任务侧栏默认收起，hover 边缘/入口后作为浮层出现；固定后才占布局宽度。搜索、固定/收起按钮在侧栏头部，不能移到主内容区。
- 侧栏状态存储在 `localStorage` 的 `start-sidebar-collapsed`；搜索、焦点和鼠标移入浮层时应保持打开，移动端支持点击入口和遮罩关闭。
- 输入面板外层是暗灰底座，底部“个人工作空间”；内层圆角面板放 textarea 和工具条。流光只沿内层一圈。
- 使用官方 `border-beam@1.4.1`：聚焦后约 3.6 秒一圈，打字不应中断，失焦淡出，减少动态效果时用静态边线。保持原生 textarea、输入法保护、Cmd/Ctrl+Enter、忙碌时禁止重复提交。
- 场景卡片是客户管理 / 审批工作台 / 数据概览 / 任务管理，保留线性 icon、01–04 和简短描述。

## 开发配置与数据

可选环境变量由进程读取；应用**没有自动加载 `.env` 文件**。按需在启动前 `export` 或写在命令前：

| 变量 | 默认 / 含义 |
| --- | --- |
| `PORT` | `4317`，仍仅绑定 `127.0.0.1` |
| `AGENT_MODEL` | `gpt-6-astra`，服务端执行模型；前端部分标签目前仍硬编码默认模型 |
| `CODEX_BIN` | 仓库内 `node_modules/.bin/codex`；自定义路径请用绝对路径 |
| `CHROME_BIN` | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` |

任务 JSON、PNG/检查结果及临时作业在 `data/`；草稿和部分 UI 偏好在浏览器本地存储。GitHub 同步源码不等于备份这些数据。不要把运行目录拿来清理或用测试夹具覆盖。

`npm run build` 会重新生成 `assets/theme.css` 和 `assets/semi-mapping.json`。应修改上游变量或映射脚本后构建，不要只手改生成 CSS。当前是 506 个变量、27 项初始语义映射、38 个组件家族；不代表全部组件视觉/行为与 Figma 一致。原始公司组件说明可在本地查阅，但生成提示词当前只带语义映射和开源 Semi API 声明。

## 验证与已知限制

- 基线命令：`npm ci` → `npm run build` → `npm test`。测试自动创建被 Git 排除的 `data/`，不需要先启动服务器，也不调用真实模型。
- 后续 UI 修改用桌面和 390px 手机宽度检查：黑洞位置/文字可读性、抽屉固定和浮出、输入聚焦流光、四卡片、页面切换与动画释放、减少动态效果和无 WebGL 降级。
- `scripts/smoke-agent.mjs` 和 `scripts/e2e*.mjs` 涉及真实生成；不是每次提交必跑。`scripts/*-review.mjs` 是各阶段的历史检查，可能依赖旧文案、4318 端口或已有任务，不能当成当前页面的完整验收。
- Chrome 截图只检查 1440×900 / 390×844 的初始渲染，不检查所有业务流程，不做 Figma 像素对比或美观判断。
- 服务只面向个人可信需求。iframe sandbox / CSP、请求拦截、临时 HOME、read-only CLI 沙箱均需保留，但它们不是容器/虚拟机或 OS 级网络/CPU/内存隔离。
- 当前没有自动 CI 工作流。干净安装、构建与 10 项测试的交接结果见 `docs/REPOSITORY-BASELINE.md`。
- 包名、启动文件、部分历史文档仍叫 JF Studio；无需批量改名。多层 CSS 和较密集的 `main.tsx` 是现有技术债，拆分时逐步迁移并做回归。
- Vite 的 `@` 别名使用 URL pathname；项目放到包含中文/空格的完整路径后若出现模块解析问题，先检查 `vite.config.ts` 的 URL 路径解码，不要从旧临时目录直接覆盖配置。

## Cursor 与 Codex 协作

在同一目录切换工具前检查 diff，明确哪一个工具负责当前文件。需要并行做功能时，用独立分支/worktree；不同 worktree 的 `data/`、依赖与启动端口要各自管理，不共享临时作业目录。主分支保持可启动状态，避免两端同时重写首页样式。

可以将下面这段作为 Cursor 的第一条任务：

> 请先阅读 AGENTS.md、README.md 和 CURSOR-HANDOFF.md，并检查当前 Git diff。总结 Start 已有的生成链路与未完成能力。首页黑洞的位置、银白光流、标题布局、hover 侧栏和双层流光输入框已确认，除非本次任务要求，请保留。继续实现我接下来提出的功能，并按修改范围构建、测试和做实际 UI 验证。

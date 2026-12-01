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

1. 输入中文需求，或将 `.txt` / `.md` 文本追加到需求中；首页五个页面类型可填入起始需求。
2. 通过本地 Codex CLI 调用默认模型 `gpt-6-astra`，生成单文件 React TSX 页面。
3. 检查导入白名单、esbuild 编译、真实 React/Semi 类型声明及桌面/手机首屏渲染；可修复错误最多两次。
4. 将每次生成保存为独立版本，在任务侧栏中继续修改或切换版本；预览、源码、检查与截图可查看。
5. 导出包含源码、主题、预览及已有检查证据的 ZIP。
6. 在“设计规范”页查看 JF Matrix 与 Semi 的家族映射；任务工作区里的“组件规范”仍可查看类型声明原文。
7. 在“项目”页先看到项目卡片：默认图标、名称、描述、创建时间和任务数量，没有截图。点进项目后才是任务卡片，页面任务仍用最新桌面检查截图，对话任务单独列出。顶层只有“新建项目”，弹窗校验空名称和重名，描述可选；项目内部才有“新建任务”，新对话会归入当前项目。未归入项目的任务合成一张入口卡片。删除项目只把任务放回未归入，不删除任务或对话。侧栏共用同一套项目，记录在 `data/library.json`（含 description），不进入 Git。

已保存的列表页里，筛选和部分操作用了浏览器原生 `select`、`input`、`button`，没有全部落到 JF Matrix / Semi 组件。这是生成能力的缺口，当前先不改提示词和检查器；先把平台本身搭起来，再补组件调用。

目前不是多文件代码仓库 Agent，也没有完整 Skill 安装/执行平台、多租户后端或自动部署。“设置”页只读展示当前模型、Codex 连接和本机数据位置，不能在界面内切换模型；资料上传与检索尚未接入。Skill 入口的当前能力以页面提示与实际代码为准，不要把入口当成能力已完成。

界面布局参考 Open Design 的结构（导航、项目页、左对话右画布），但聚焦 B 端页面设计；首页黑洞、标题和输入框按已确认设计保留。除首页外的工作区、项目页、设置页和规范页使用与首页同一套深色界面；生成页面的预览保持页面本身的颜色。工作台基础组件在 `src/components/ui/`，按 Watermelon / Radix 原语接入同一套主题（`src/components/ui/theme.css`）：主按钮是浅色胶囊，次按钮是表面色胶囊，搜索、选择器和弹窗共用表面、文字、圆角和描边。弹层在侧栏之上。生成页面仍用 Semi，不走这套组件。项目保持 React 18；`radix-ui` 的 peer 已包含 React 18，这次没有升级。

提交需求后立即进入对话页：这条需求先显示为“生成中”的一轮对话，右侧画布显示生成进度，不停留在首页。生成调用本机 Codex CLI（默认 `gpt-6-astra`）。`codex exec --json` 的文本增量写入作业的 `stream`，对话里按约 0.4 秒刷新显示；这是模型输出，不是演示动画。编译、类型检查和截图阶段不再产生新的文本。此时任务还没有保存，版本在生成成功后才写入 `data/` 并出现在任务列表；失败时这轮对话标为“未完成”，需求放回输入框。服务端的运行状态不含需求文本，所以进行中的这轮对话由前端存在 localStorage（`jf-pending-turn`，按作业 id 匹配），同一浏览器刷新可恢复，换浏览器打开只能看到进度提示。

Cursor 用于开发 Start；Start 运行时的模型适配器仍是本地 Codex CLI。Cursor 的 GitHub 登录、Cursor 订阅、GitHub 仓库权限与 Start 的模型登录是不同配置。真实生成会使用本机 Codex 登录账户的用量；普通首页黑洞动画和输入框流光不调用模型。

## 结构与关键文件

| 路径 | 作用 |
| --- | --- |
| `src/main.tsx` | 应用状态、任务分组/版本、API、视图切换、生成/导出入口 |
| `src/studio-dark.css` | 首页以外的深色界面；不改变首页，也不改变生成页预览的颜色 |
| `src/GravityVisual.tsx` | 首页按需挂载黑洞渲染器，离开时清理 |
| `src/black-hole-renderer.js` / `.d.ts` | WebGL 体积光流、镜头、HDR 光晕、交互与销毁接口 |
| `src/black-hole-home.css` | 黑洞首页布局、标题、页面类型与静态降级偏移 |
| `src/StartComposer.tsx` / `start-composer.css` | 首页和任务页共用的双层输入面板、设计规范入口、文本导入、提交、聚焦流光 |
| `src/useStartSidebar.ts` / `start-sidebar.css` | hover 抽屉、固定模式、搜索/焦点保护与响应式 |
| `src/StartHomeFollow.tsx` | 首页输入框下方的页面类型胶囊与最近任务 feed 流 |
| `src/StartSystems.tsx` / `start-systems.css` | 设计规范页：左侧组件家族，右侧映射与说明 |
| `src/StartScenarios.tsx` | 旧的四张场景卡片，首页已不再使用 |
| `src/StartProjects.tsx` / `start-projects.css` | “项目”页的项目卡片、下钻后的任务网格/列表、搜索和排序 |
| `src/task-folders.tsx` / `task-folders.css` | 侧栏与项目页共用的新建项目、重命名、删除和移动；弹窗使用 `src/components/ui` 的 Dialog、Field 和 Button |
| `server/library.mjs` | 项目、描述与任务归属，写入 `data/library.json` |
| `src/Catalog.tsx` / `Checks.tsx` | 组件证据和生成结果检查视图 |
| `src/CodeView.tsx` / `code-theme.ts` | 源代码面板的 TSX 高亮：Shiki 按需加载，配色取自工作台色板 |
| `src/components/ui/` | 工作台唯一一套基础组件：Button、Input、Textarea、Field、Dialog、Select、Search、Disclosure、Spinner |
| `server/index.mjs` | localhost Express、会话验证、任务保存与 API |
| `server/agent.mjs` / `schema.json` | Codex 执行适配器、输出结构和自动修复循环 |
| `server/compiler.mjs` / `typecheck.mjs` | 导入限制、打包和实际类型检查 |
| `server/inspection.mjs` / `inspection-worker.mjs` | 独立 Chrome 双尺寸初始渲染检查，45 秒超时 |
| `server/catalog.mjs` | 选取开源 Semi 类型声明与本地设计证据 |
| `server/export.mjs` | 导出 ZIP（目前依赖 `/usr/bin/zip`） |
| `assets/` | Figma 原始变量/组件证据、目录、生成主题和映射 |
| `public/` | 静态降级黑洞图、历史 logo、依赖许可证 |
| `vendor/beautiful-ui/` | 上游注册表/原始组件与 MIT 许可证 |
| `tests/` | 自动检查；修复循环使用确定性假执行器。App Server 协议和设计工具另有假服务测试 |
| `data/` | 本机任务与截图，不入 Git |

调用链有两条，默认仍是旧链路：需求 → `/api/generate` → `codex exec --ephemeral` 结构化 TSX → 导入/编译 → 类型 → Chrome 双尺寸检查 → `data/<id>.json` → sandbox iframe 预览 / ZIP 导出。服务同时只处理一个生成任务，运行状态在内存，版本数据在磁盘。

本机 `启动 JF Studio.command` 会带上 `START_AGENT_HARNESS=app-server`。直接 `npm start` 仍是旧链路。App Server 使用项目锁定的 Codex `0.166.0`，不是全局安装。进程是 `node_modules/.bin/codex app-server --stdio`。`server/codex-app-server.mjs` 负责 stdio JSON-RPC；`server/harness.mjs` 把 `thread/start`、`thread/resume`、`turn/start`、`turn/steer`、`turn/interrupt` 转成任务状态。产品任务 id 与底座 `threadId` 分开，记录在 `START_HARNESS_DIR`（默认 `data/harness/`，不进入 `/api/projects`）。Codex `0.166.0` 在 `approvalPolicy: never` 下会拒绝 MCP，错误是 `MCP tool call requires approval, but approval policy is never`。因此只给 `design_tools` 设置 `default_tools_approval_mode="approve"`，shell 和文件改写仍不自动放行。`thread/start` 的开发说明和每一轮发给模型的文本都带上 Start 任务 id，对话里仍只保留用户原文。离开正在执行的会话（新建任务、打开已保存项目或其他会话）会请求中断。App Server 的 JSON-RPC 默认 120 秒超时，可用 `START_APP_SERVER_RPC_MS` 调整。打开失败不会让后续请求一直 503，下次会重新打开。SIGINT / SIGTERM 会关掉 App Server 子进程。

设计工具是 `server/design-tools-mcp.mjs`，同时接受按行 JSON 和 `Content-Length` 帧。它只暴露 Semi 公开类型、编译、类型检查和浏览器检查。Codex 会把会话工作目录设成 harness 目录，工具进程再切回仓库根目录读取目录和编译器，并在 harness 目录里放一个 `node_modules` 符号链接，让类型检查能解析 Semi。检查临时目录用 `START_INSPECTION_ROOT`，默认同 harness 目录。产物只写任务子目录。这不是默认生产路径，旧任务、版本和导出仍走原来的 `data/`。服务重启后，未完成轮次标为 `incomplete`，不能从工具调用中间恢复。前端只请求 Start 后端。对话按轮次显示用户消息和对应回复，当前轮次的文字随增量更新。对话组件在 `src/workspace-chat.tsx`。已经到达的文字立即显示；生成中约每 100 毫秒向本机拉一次新文字，工具行来自每轮的 `tools[turnId]`。工具调用在执行中的轮次展开，历史轮次默认收起；重启后从 `thread/turns/list` 补回文字和工具记录。右侧预览默认关闭。某一轮成功编译、类型检查或浏览器检查后，这一轮的 `preview.html`、`App.tsx` 和截图会复制到 `tasks/<id>/versions/<turnId>/`，对话里显示为「版本 1」「版本 2」。点某一版的文件才展开预览，并读取那一版的副本；任务目录根上的文件始终是最新一轮。服务重启后，已有产物会补记到最近一轮写过文件的对话上，更早被覆盖的内容无法找回。文件没有变化的轮次不会再记一版。预览、`App.tsx` 和桌面/手机截图从任务目录经 `/api/harness/tasks/:id/artifacts/:name` 读取，只允许 `preview.html`、`App.tsx`、`desktop.png`、`mobile.png`。旧项目预览仍读取 `data/` 里的 HTML。

`node scripts/verify-app-server.mjs` 会启动真实模型，最多 4 轮、每轮 180 秒，并写入系统临时目录。它不是 `npm test` 的一部分。协议、竞态和工具隔离由 `tests/app-server-harness.test.mjs`、`tests/design-tools.test.mjs` 用假 App Server 覆盖。

API 包括 `GET /api/status`、`GET /api/projects`、`GET /api/catalog`、`POST /api/generate`、`GET /api/export/:id`。前端从服务注入的 meta 标签取得会话令牌，API 请求需相应 `X-Session-Token`，不要为了调试删掉校验。

## 已确认的设计，不要在功能开发中回退

### 黑洞与标题

- 黑底、银白、高密度白炽上弧，外层有细丝翻涌与弦振；前景盘带较细、有弧度，向两侧延伸。衔接要平滑，不能出现两个凸起、断口或切成直线。
- 流向保持：前景左→右，后侧右→左，上弧右→顶部→左，下弧左→底部→右。入场推进和黑洞区域滚轮推拉保留。
- 用户最后明确要求：**黑洞位置不要动。** 当前两个着色器投影中心都是 `vec2(.495,.475)`，降级图片横移 `-4.4%`。调整标题时不要改这些参数。
- 标题“让想法，自成宇宙。”位于下方暗部，视觉上略压在黑洞下缘；输入框跟随标题布局。桌面标题 margin 是 `clamp(-112px,-8vw,-72px) 24px 25px`，窄屏 `-32px 18px 24px`，记录为基线而非所有尺寸的固定像素要求。
- hero 网格首行保持 `max-content`，此前自动收缩曾让高亮压住文字。没有“欢迎使用 Start”小眉题，也没有右上角调试条。
- 动效是 WebGL 视觉近似，未连接外部视频服务或 88API；不是严格的相对论/MHD 科学模拟。

### 侧栏、输入框与首页结构

- 桌面左边保留 52px 窄导航，入口依次为首页与任务、项目、设计规范（独立页面）、Skill，设置固定在底部；窄屏时导航横排，设置靠右。任务侧栏默认收起，hover 边缘/入口后作为浮层出现；固定后才占布局宽度。搜索、固定/收起按钮在侧栏头部，不能移到主内容区。
- 侧栏状态存储在 `localStorage` 的 `start-sidebar-collapsed`；搜索、焦点和鼠标移入浮层时应保持打开，移动端支持点击入口和遮罩关闭。
- 输入面板外层是暗灰底座，底部“个人工作空间”；内层圆角面板放 textarea 和工具条。流光只沿内层一圈。
- 使用官方 `border-beam@1.4.1`：聚焦后约 3.6 秒一圈，打字不应中断，失焦淡出，减少动态效果时用静态边线。保持原生 textarea、输入法保护、Cmd/Ctrl+Enter、忙碌时禁止重复提交。
- 生成按钮默认是箭头：没有内容时变暗，输入后是浅色圆钮。点了开始之后、输入框为空时才换成虹彩光环和圆角方块，再点方块会停止本次生成。生成过程中一旦继续输入，按钮变回可发送的浅色箭头；发送后输入清空并回到停止方块，这句话留在对话里作为下一轮，等当前生成结束后接着处理，不会中断本次生成，也不显示排队。生成进行时也可以新建或打开其他任务；当前生成继续在后台进行，侧栏可返回查看。对话和画布里的“思考中”使用 `thinking-orbs@0.3.2` 的 `composing`。减少动态效果时光环停住，球体停在静态帧。工作区侧栏标题 “Start” 使用浅色，避免深色字落在深色侧栏上。
- 输入框下方是列表、表单、详情、工作台、仪表盘，保留线性图标、01–05 和简短说明；其下是当前设计规范入口和最近任务。点击类型只填入需求，不自动提交。任务页使用同一套输入框，底部固定显示 JF Matrix；右侧画布在预览、源码和检查之上有版本缩略条。
- 「源代码」面板显示本轮 `App.tsx`，用 Shiki 做 TSX 高亮：字符串绿、关键字蓝、类型与 JSX 标签青、函数名金、注释灰斜体，其余用 `--ink`。面板底色 `#0b0f13`、等宽 12px，与工作台深色一致，不回到旧的浅色主题底色。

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
- `npm run build:demo` 生成 `demo/index.html`，可双击打开看界面。演示包不带会话令牌，也不会请求本机 Codex；点击生成只会说明不能调用本机 Agent。`demo/` 不进入 Git。
- 后续 UI 修改用桌面和 390px 手机宽度检查：黑洞位置/文字可读性、抽屉固定和浮出、输入聚焦流光、页面类型与最近任务、设计规范页、版本缩略条、页面切换与动画释放、减少动态效果和无 WebGL 降级。
- `scripts/smoke-agent.mjs` 和 `scripts/e2e*.mjs` 涉及真实生成；不是每次提交必跑。`scripts/*-review.mjs` 是各阶段的历史检查，可能依赖旧文案、4318 端口或已有任务，不能当成当前页面的完整验收。
- Chrome 截图只检查 1440×900 / 390×844 的初始渲染，不检查所有业务流程，不做 Figma 像素对比或美观判断。
- 源代码面板用 Shiki 的 JavaScript 正则引擎，按需加载，只在打开「源代码」标签时才拉取 grammar；加载失败或未完成时退回纯文本，不阻塞面板。token 配色在 `src/code-theme.ts`，需要时改那里，不要在 CSS 里覆盖单 token 颜色。
- 服务只面向个人可信需求。iframe sandbox / CSP、请求拦截、临时 HOME、read-only CLI 沙箱均需保留，但它们不是容器/虚拟机或 OS 级网络/CPU/内存隔离。
- 当前没有自动 CI 工作流。干净安装、构建与 10 项测试的交接结果见 `docs/REPOSITORY-BASELINE.md`。
- 包名、启动文件、部分历史文档仍叫 JF Studio；无需批量改名。多层 CSS 和较密集的 `main.tsx` 是现有技术债，拆分时逐步迁移并做回归。
- Vite 的 `@` 别名使用 URL pathname；项目放到包含中文/空格的完整路径后若出现模块解析问题，先检查 `vite.config.ts` 的 URL 路径解码，不要从旧临时目录直接覆盖配置。

## Cursor 与 Codex 协作

在同一目录切换工具前检查 diff，明确哪一个工具负责当前文件。需要并行做功能时，用独立分支/worktree；不同 worktree 的 `data/`、依赖与启动端口要各自管理，不共享临时作业目录。主分支保持可启动状态，避免两端同时重写首页样式。

可以将下面这段作为 Cursor 的第一条任务：

> 请先阅读 AGENTS.md、README.md 和 CURSOR-HANDOFF.md，并检查当前 Git diff。总结 Start 已有的生成链路与未完成能力。首页黑洞的位置、银白光流、标题布局、hover 侧栏和双层流光输入框已确认，除非本次任务要求，请保留。继续实现我接下来提出的功能，并按修改范围构建、测试和做实际 UI 验证。

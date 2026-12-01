# Start — 个人设计执行 Agent

本机运行的 React + TypeScript + Semi Design 工作台：输入需求，生成可交互页面，通过编译、类型与浏览器检查，保存版本并导出源码。首页使用本地 WebGL 银白黑洞光流，支持入场推进和滚轮推拉。

私有源码仓库：[tuzi0131/Start](https://github.com/tuzi0131/Start)。开发前阅读 [AGENTS.md](AGENTS.md)；完整背景、已确认设计和功能边界见 [Cursor 交接说明](CURSOR-HANDOFF.md)。

## 安装与启动

当前验证环境：macOS、Node.js 24、npm、本机 Google Chrome、`/usr/bin/zip`。包名 `jf-design-agent` 和 JF Studio 启动文件保留历史命名。

```sh
git clone https://github.com/tuzi0131/Start.git
cd Start
npm ci
npm run build
./node_modules/.bin/codex login
npm start
```

访问 [http://127.0.0.1:4317](http://127.0.0.1:4317)。已有本机项目可在安装和构建后双击 `启动 JF Studio.command`。

服务提供构建后的 `dist/`；修改前端后重新运行 `npm run build` 并刷新页面。修改服务端后重启 `npm start`。没有默认 `npm run dev`，请勿把单独 Vite 页面当作完整后端环境。

项目使用自己的 `node_modules/.bin/codex`，不替换全局安装。复用本机 CLI 登录，默认模型 `gpt-6-astra`；真实生成使用该账户的 Codex 用量，与 Cursor 的开发订阅及 GitHub 登录分开。不要把凭据写进代码、聊天或仓库。黑洞和流光动画不调用模型。

可选环境变量为 `PORT`、`AGENT_MODEL`、`CODEX_BIN`、`CHROME_BIN`、`START_AGENT_HARNESS`、`START_HARNESS_DIR`、`START_INSPECTION_ROOT`、`START_APP_SERVER_RPC_MS`。应用直接读取进程环境，不会自动读取 `.env`；具体默认值见交接说明。默认生成链路仍是一次性 `codex exec`。本机双击 `启动 JF Studio.command` 会设置 `START_AGENT_HARNESS=app-server`。直接执行 `npm start` 仍走旧链路。设置该变量后，新的对话走项目内 Codex `0.166.0` 的 App Server，启动命令是 `node_modules/.bin/codex app-server --stdio`。会话使用 `thread/start`、`thread/resume`、`turn/start`、`turn/steer`、`turn/interrupt`。旧的 `/api/generate` 和 `/api/cancel` 会返回 409，避免同一条消息走两套链路。设计工具只给这个 MCP 服务预审批；shell 仍受 `approvalPolicy: never` 约束。例如自定义 Chrome：

```sh
CHROME_BIN='/absolute/path/to/chrome' npm test
```

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm ci` | 按锁文件安装依赖 |
| `npm run build` | 生成主题/映射、TypeScript 检查、Vite 构建 |
| `npm test` | 10 项编译、目录、类型、浏览器、导出与修复循环检查；不调用真实模型 |
| `npm start` | 启动本机 Express 工作台 |
| `npm run build:demo` | 打开展示用的 `demo/index.html`。只有界面，不调用本机 Agent |
| `node scripts/build-catalog.mjs` | 从组件证据与当前 Semi 类型声明重建目录 |
| `node scripts/smoke-agent.mjs` | 真实模型生成检查，会使用模型用量 |

测试需要 Chrome，首次运行会自动创建 `data/`。历史 `scripts/*-review.mjs` 可能依赖旧 UI、端口或任务夹具，先阅读再运行；不要把旧检查当作当前首页视觉基准。仓库交接验证记录在 [docs/REPOSITORY-BASELINE.md](docs/REPOSITORY-BASELINE.md)。

## 数据与设计资产

- `data/`：本机任务、版本、截图和临时作业；不进入 Git。草稿和部分界面偏好保存在浏览器本地。
- `assets/figma-tokens.json`：导出的 8 个集合、506 个变量，保留模式、别名和 Web 命名。
- `assets/theme.css`、`assets/semi-mapping.json`：构建生成，包含亮暗主题和 27 项初始语义映射；尺寸、字体、阴影和全部组件等价性尚未完成审计。
- `assets/figma-components.raw.json`、`assets/component-catalog.json`：本地组件证据与检索目录，38 个家族、188 个结构、29 个显式 Legacy；现行候选不等于已核验发布。
- [Figma 设计资产](https://www.figma.com/design/dNrmUgy4BvaHbY8UxRNqDG)：当前没有实时同步或截图像素比对。
- 模型提示词使用语义映射和开源 Semi API 声明，原始公司组件说明当前不进入提示词。完整规范发送给模型属于另一个范围，不能在无关修改中扩大。
- 保留 `vendor/beautiful-ui/LICENSE` 和 `public/licenses/border-beam.txt` 等上游许可。

GitHub 是源码同步位置，克隆不会带来用户任务、模型登录、`.env`、`node_modules/` 或 `dist/`。本机任务数据需单独备份。当前没有公网部署。

## 执行与隔离边界

生成过程为：Codex 结构化 TSX → 导入白名单/esbuild → 实际 TypeScript/Semi 类型 → 独立 Chrome 双尺寸初始渲染。编译、类型和运行错误最多自动修复两次；基础设施错误直接报告。任务保存为独立版本，导出 ZIP 包含源码、主题、预览与已有检查证据。

服务仅绑定 `127.0.0.1`，验证 Host、Origin 和随机会话令牌。生成代码只允许 React/Semi 相关导入，并在没有同源权限的 `sandbox="allow-scripts"` iframe 中执行；CSP 限制外部资源、连接、表单和 eval。CLI 使用独立临时目录、read-only 沙箱和 never 审批策略，不执行模型给出的 shell 命令。

以上不是虚拟机或多租户代码执行平台，不能保证 OS 级读取/网络/CPU/内存隔离。适合个人可信需求；不要直接开放公网。导出工程独立启动后不再位于工作台预览沙箱。

自动截图只覆盖 1440×900 和 390×844 的首屏；溢出与标签检查是启发式提示，不代表完整业务、可访问性或视觉验收。当前不提供通用多文件工程执行、完整 Skill 平台或自动部署。

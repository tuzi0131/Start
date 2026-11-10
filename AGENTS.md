# Start — repository instructions

## 工作方式

- 这是个人本机设计执行 Agent。产品名是 **Start**；`jf-design-agent` 包名和 JF Studio 启动文件是历史命名，别为统一名称做无关迁移。
- 先读 `README.md` 和 `CURSOR-HANDOFF.md`，再检查实际代码。根目录的 `*-REVIEW.md`、`VERIFICATION.md` 是历史记录，不能据此覆盖当前设计。
- 用中文沟通。先完成用户要求的小范围修改，再说明修改、验证和剩余限制；不要顺手重写应用或替换技术栈。
- Codex 和 Cursor 共享同一个 Git 仓库。开始前看 `git status` / diff，保留已有改动；不要覆盖另一工具正在修改的文件。并行开发用独立分支和 worktree。

## 命令与入口

- Node.js 24；按 `package-lock.json` 用 `npm ci` 安装。
- `npm run build`：生成主题和语义映射、TypeScript 检查、Vite 构建。
- `npm start`：Express 提供 `dist/` 和 API，地址 `http://127.0.0.1:4317`。在仓库根目录执行。
- 修改前端后需要重新 build；只改前端通常不必重启 Express。修改服务端才重启；不要为了检查静态资源中断正在生成的任务。
- `npm test`：现有 10 项确定性测试，包含真实 Chrome 渲染检查；修复循环使用本地假执行器，不调用模型。需安装 Chrome，非默认路径用 `CHROME_BIN`，导出测试需要 `/usr/bin/zip`。
- `node scripts/smoke-agent.mjs`、`scripts/e2e*.mjs` 不是默认检查：其中包含真实模型请求，运行前确认当前任务确实需要真实生成。

## 已确认的首页设计

- **不要移动或缩放已确认的黑洞来修正文案布局。** 如用户只调标题/输入框，只修改对应布局。
- 保留黑底银白光流、厚重白炽上弧、向两侧延伸的盘面、较细且有弧度的前景光带和光滑衔接；不能退回直线、接缝凸起、糊化或重影。
- 流向：前景从左到右，后侧从右到左；上弧从右上绕向左，下弧从左下绕向右。保留入场推进、黑洞区域滚轮推拉和局部弦振。
- 渲染器是本地 WebGL 视觉近似，禁止未经用户要求接入外部视频/88API 服务。不要宣称这是严格相对论或磁流体模拟。
- 黑洞位于 `GravityVisual.tsx`、`black-hole-renderer.js` 和 `black-hole-home.css`。保留卸载清理、离屏/后台暂停、减少动态效果与 WebGL 不可用时的静态降级。
- 标题是“让想法，自成宇宙。”，压在黑洞下方暗部；保留 hero 的 `grid-template-rows: max-content ...`，避免画布行塌陷使高亮遮字。
- 不恢复“欢迎使用 Start”眉题或右上角动效调试控件。
- 保留左侧窄导航。历史侧栏收起后 hover 浮出，不挤压正文；搜索和固定/收起按钮位于侧栏内部。保持键盘焦点、搜索时不误收起和移动端点击开关。
- 输入框有内外两层：原生 textarea 与工具条在内层，工作空间栏在外层底部。`border-beam@1.4.1` 聚焦流光仅围绕内层，输入时持续、失焦淡出；减少动态效果时静态描边。保留 Cmd/Ctrl+Enter 和输入法保护。
- 输入框下方是五个 B 端页面类型（列表、表单、详情、工作台、仪表盘），保留线性图标、01–05 编号和简短说明，接着是当前设计规范和最近任务。不要把这些内容挪到黑洞或标题上。

## 代码与数据边界

- `src/main.tsx` 管理任务/版本/页面状态；生成、预览、检查和导出链路不能被视觉修改破坏。
- CSS 有多层历史样式；先确认导入顺序和最终选择器，用局部作用域修复，避免全局覆盖 Semi 或所有按钮。
- `assets/figma-tokens.json` 是主题输入；`assets/theme.css`、`assets/semi-mapping.json` 是生成物，主题调整要改上游并重新构建。不要宣称现有映射覆盖全部 Figma 组件。
- 保留 `vendor/beautiful-ui/LICENSE` 和 `public/licenses/border-beam.txt`。外部依赖按锁文件管理，不无故升级。
- `data/` 是用户任务、版本与截图，不能清空、作为测试夹具覆盖或提交到 Git。干净测试使用临时副本/独立 worktree；UI 验证不要顺手提交真实生成。
- 不提交 `.env*`（示例除外）、密钥、Codex/GitHub 登录配置、`node_modules/`、`dist/` 或运行日志。密钥只在用户本机配置，不能要求粘贴到聊天。
- 保持 localhost 绑定、Host/Origin/会话令牌校验、导入白名单、预览 iframe sandbox 和 CSP。现有实现不是多租户安全执行平台。
- 业务模型调用在 `server/agent.mjs`，默认复用本机 Codex CLI 登录；不要把 Cursor 订阅当成 Start 的模型凭据。公司组件原始说明当前不进入生成提示词，别无意扩大上传范围。

## 验收与交接

- 前端代码变更至少运行 `npm run build`。生成、类型校验、导出或检查器变更运行相关测试，交付前按范围运行 `npm test`。
- 影响布局时实际检查桌面和 390px 手机宽度、侧栏展开/收起、输入聚焦、键盘和减少动态效果。构建通过不等于视觉通过。
- 历史 `scripts/*-review.mjs` 含旧文案、端口或任务夹具，先读再运行；不能拿它们的旧断言推翻已确认的页面。
- 不把依赖缺失/浏览器启动失败报告成产品测试通过；记录明确原因和验证范围。
- 有启动、架构、功能边界变化时同步 `README.md` / `CURSOR-HANDOFF.md`。提交聚焦单一任务，不强推或重置用户历史。

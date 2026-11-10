最新状态见 REGISTRY-INTEGRATION.md（2026-11-06）：主操作已通过官方 shadcn registry 接入独立 Button，以下早期记录保留作为历史。

# Beautiful UI 接入（2026-11-05）

官方来源 https://www.beautifului.dev/ ，许可 https://www.beautifului.dev/license 。官网提供 Copy code / View code 的 React TSX 源码，含 Tailwind 工具类、站点语义颜色变量，部分组件引用站点私有路径 GlideMenu 和 Central Icons。当前页面未提供可核实的完整 npm 包安装/API 文档，因此采用官方明确支持的复制源码方式，不安装名称近似的第三方包。

官方原始源码保存在 vendor/beautiful-ui/original，校验值与来源见 SOURCES.json，完整 MIT 许可保存在 LICENSE（Copyright 2026 Shane Levine）。src/beautiful-ui/controls.tsx 是本项目适配版，非官方包的未经修改导出。将 Tailwind 类改编为本项目 CSS，避免引入第二套全局样式；本轮无需新增依赖。

接入范围：
- SearchList 的搜索行、搜索图形、受控输入和清除动作：历史搜索、组件规范搜索。结果仍由本项目实际数据筛选，不保留演示条目。
- FineTuneCard 的类型菜单：版本选择、手机任务选择、规范状态筛选。保留触发器/展开箭头/选项选择关闭结构，扩展为受控通用 Picker；新增 portal、屏幕定位、listbox/combobox 语义、方向/Home/End/Enter/Escape/Tab、前缀检索、外部点击关闭、禁用与焦点管理。
- SidebarNav 的 RailButton：历史任务、资产入口、示例需求、工作区标签和预览尺寸按钮。保留语义 button 及原有 tab 行为；没有移植演示工作区菜单、Upgrade 等不存在的功能。
- 未复制站点 GlideMenu 动态高亮依赖；采用静态选中/悬停与低幅过渡，并支持减少动态效果。

未覆盖：Semi 的主操作 Button、TextArea、Tag、Spin、Toast 继续工作，它们已是组件库控件；本轮未把复杂 PromptBar 的演示模型选择/语音/命令功能引入。说明和规范中的 details/summary 仍为已有折叠语义控件，因为该网站没有核实到通用 Accordion。不是“全部换成 Beautiful UI”。所有原生 select 已移除；底层输入/button 的语义 HTML 刻意保留以支持键盘和辅助技术。

验证：构建通过；Beautiful UI 专项浏览器脚本验证键盘、焦点、点击外部关闭、清空搜索、无原生 select、窄屏菜单边界、减少动态效果。navigation-review 和 ui-review 覆盖五档宽度、长名称、旧记录独立/版本分组、草稿与快捷键、防重复提交。测试 fixtures 不当作真实 Agent。真实生成/修改/导出由 e2e-v2 独立验证。

Agent 生成页面仍使用 Semi/JF Matrix，未改生成指令、编译器或隔离策略；无部署或 GitHub 推送。原有记录不迁移、不覆盖。

## 后续完成范围（以下更新取代前文的未覆盖描述）

主操作改用官方 PromptBar 发送动作的 ActionButton 适配件：新建、生成/修改、重试、导出、返回与修复。补充 loading、disabled、forwardRef；没有伪称独立官方 Button。ApprovalCard 引用的私有 atoms/Button 未获得完整源码，所以没有假造该依赖。Thinking 的可展开网格、按钮和箭头适配为 Disclosure，替换任务信息、需求、假设、检查详情和嵌套规范。去掉演示计时和虚构推理，增加 aria-controls、折叠内容 inert、键盘与 reduced-motion。

仍保留 Semi TextArea、Tag、Spin、Toast、Tooltip；官网未核实到独立通用输入、状态标签、Toast、Tooltip、ScrollArea 的完整替代件。PromptBar 的模型选择、语音和命令演示不适合现有功能，没有整块搬入。原生滚动加样式保持原样，不声称全部控件来自 Beautiful UI。

图标：重新查看 https://iconists.co/license 。SidebarNav 源码确实导入 Central Icons 外部包。其许可独立于组件的 MIT，要求相应许可和席位，并限制原始资产公开共享、全量嵌入及单独提取。有限免费版本是否涵盖所需图标尚未验证，本项目也无已确认购买证明，因此未安装或复制。保留 Semi Icons，本地 LICENSE 为 MIT（2021 DouyinFE）；Disclosure 箭头来自 Beautiful UI 公开内联 SVG。

构建与 10 项测试通过，home/ui/sidebar/beautiful-ui/disclosure review 覆盖四档宽度、场景卡片、草稿、重复提交防护、导航、组合框、Enter/Space、链接焦点与 inert、减少动态效果。主视觉算法文件未修改，只迁移 CSS 的按钮选择器到新组件。

真实 e2e-v2 通过：首次生成含 Semi API 类型验证及双尺寸截图；修改生成第二版、版本切换、预览状态保留；ZIP 包含 inspection.json、desktop.png、mobile.png、design-evidence.json；刷新恢复，无页面异常。测试在独立工作副本运行，生成记录不覆盖交付项目数据。无新增依赖、部署或推送。隔离机制未变：生成代码导入白名单、浏览器受限预览/CSP及外部请求阻断，不是操作系统级虚拟机。

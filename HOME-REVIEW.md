# Start 首页与导航整合（2026-11-05）

首页主区仅保留欢迎语、主视觉、对话输入和四张有效场景卡片；预览、源码、检查面板在已生成任务中显示，组件规范仍有入口。场景卡片填入完整提示词并聚焦输入框，不自动提交。

按用户本轮六张截图实际像素调整：新建任务按钮无边框；任务列表单行名称/超宽省略；完整名称、本地时间、版本/历史记录信息在实际 Semi Tooltip 中显示，支持 hover/focus/Escape，不使用原生 title。触屏选择任务后通过“任务信息”展开完整内容。主导航图标默认无文字，具有无障碍名称和 focus tooltip，点击后的页面标题明确当前入口。

项目页描述当前唯一的本地工作空间，资料空间展示已接入的 JF/Semi 资产；多项目管理、资料上传/检索、Skill 安装管理尚未实现，页面明示未接入，不伪装可执行能力。

Beautiful UI 官方 SidebarNav 引用 @central-icons-react/round-outlined-radius-2-stroke-2（Central Icons），不是内建图标集。npm 元数据为 SEE LICENSE IN LICENSE.md，作者官网独立授权条款：https://iconists.co/license 。未确认本机拥有该商业图标使用授权，故未安装/绕过，暂用已安装的 Semi IconFolderStroked、IconBookOpenStroked、IconPuzzle。浮层为已有 Semi Tooltip；不是声称来自 Beautiful UI。

用户截图中的粗滚动条为旧 conversation overflow:auto 的浏览器原生样式。官网未找到 ScrollArea 导出；保留原生滚动行为，统一细轨道与中性色，支持键盘 End/PageDown、滚轮、触控板。首页取消原先左右独立滚动区；没有隐藏必要滚动提示，也没有伪造滚动条组件。

主视觉已被最新黑洞参考取代。GravityVisual.tsx 为原生 Canvas 2D：加速收敛射线、弯曲粒子流、暗核与局部能量亮点，无外部图片/GPU依赖。requestAnimationFrame 驱动，固定粒子数、DPR 上限 2；离屏/后台停止续帧；减少动态效果绘制静态帧，用户可暂停。Canvas 不拦截指针，不遮挡输入。参考图只用于视觉理解，未复制海报文字/品牌。

验证：npm run build 通过。home-review：四场景、无边框 focus、桌面/1024/768/390 无横向溢出、键盘滚动、规范往返；sidebar-review：任务名/非原生浮层/触屏详情/三入口；ui-review：草稿、快捷键、指针反馈、减少动态效果、防重提交。真实 Astra e2e：生成、修改、类型/截图检查、版本切换、预览状态保留、ZIP 导出和重载通过。该真实流程在 Canvas 最后视觉细化前通过，最后 Canvas 单独复测输入响应与运行稳定性，不重复耗费模型调用。

动画压力检查为本机无头 Chrome 前台 45 秒 RAF 采样，不代表所有设备或无限时间保证。减少动态效果和手动暂停用实际画布像素保持不变验证。

未部署、未推送，未改生成页面的 Semi/JF 资产或执行隔离策略。原有数据保持原样。

最终 Canvas 版本 45.0104 秒采样：2696 帧，59.897 FPS，p95 16.8ms，超过 50ms 的间隔为 0。RailButton 增加 forwardRef，修复第三方 Tooltip 的稳定锚点；实际 hover 浮层边界验证通过。

# 多用户卡密与专属 UI 定制说明（`feature/multi-user-admin`）

本分支基于 `muyuewang/qq-farm-bot-li`（fork 时 `main` @ `85e246703b594cfbc663e66cc4bed620fe8bf8ea`）定制开发，
UI 与多用户/卡密体系来自 `guli524568/qq-farm-bot` 的 `feature/multi-user-admin` 分支，并针对 li 版架构做了适配。

## 分支策略
- `main`：保持与上游 `muyuewang/qq-farm-bot-li` 一致，用于跟踪上游更新。
- `feature/multi-user-admin`：本定制分支（多用户 + 卡密 + 专属 UI）。

## 已移植的多用户能力
1. **用户体系**：`core/src/models/user-store.ts`（`data/users.json`），首次启动自动把原 `admin.json` 迁移为管理员账号（`id: 'admin'`），原管理员密码不失效。
2. **卡密系统**：支持时间卡（天/月等时长，可附默认配额）、配额卡、注册设置（是否必须卡密注册、默认时长/配额）、批量生成与删除、公开卡密续费与找回密码。
3. **账号归属与配额隔离**：
   - 账号新增 `ownerId` 归属字段（历史无归属账号默认归 `admin`）。
   - `AsyncLocalStorage`（`core/src/services/auth-context.ts`）贯穿 HTTP 请求、Socket.IO 订阅与异步任务，账号列表、日志、状态、账号增删改与策略读写均按归属过滤/校验。
   - 新增账号受 `getUserQuota(userId)` 配额限制，达到上限返回明确提示；删除全部账号不再重置 `nextId = 1`，避免 ID 复用导致跨用户数据串号。
4. **会话与角色安全**：
   - `session-tokens.ts` 在 `data/admin-sessions.json` 持久化 `{ hash, issuedAt, userId }`，后端重启后普通用户仍识别为 `user`（不会变成管理员），支持 `revokeUser(userId)` 只踢指定用户会话。
   - 普通用户改密只注销本人会话；管理员改密同步更新 `admin.json` 与凭据指纹。
   - 到期用户访问业务接口返回 `403 errorType=expired`，仍可访问 `/api/user/me`、`/api/user/renew` 自助查询与卡密续费，续费成功后立即恢复；禁用/删除用户立即失效。
   - 管理类接口（`/api/admin/*`、系统更新、全局系统配置、登录设置写操作、SMTP、口令码等）仅管理员可访问；普通用户读取 `/api/settings/login-config` 只返回扫码开关布尔值（不泄露 NapCat 地址与密钥）。
5. **公告中心**：`/api/announcements`（登录可读，仅管理员可发布）+ 顶栏公告中心弹窗 + 登录公告弹窗（可设置今日不再提示）。
6. **侧栏「我的 Token」卡片与我的账户续费**：侧栏显示当前登录 Token 与一键复制；设置页「我的账户与卡密续费」展示已用配额/配额上限/到期时间并支持输入卡密一键续费。

## 已移植的 UI 设计系统
- 8 套主题（`light-blue` / `light-green` / `light-pink` / `dark-blue` / `dark-purple` / `dark-teal` / `dark-orange` / `dark-red`），首屏防闪烁脚本、Naive UI 主题联动覆盖（`createNaiveThemeOverrides`）。
- `web/src/components/ui/` 自绘组件库（`BaseButton`、`BaseInput`、`BaseSelect`、`BaseSwitch`、`SegmentedTabs`、`SceneSwitch` 等）与滑行提示指令 `v-glide-tooltip`。
- 分组侧栏（我的庄园 / 探索与成长 / 管理）+ 农场/牧场场景切换 + `DefaultLayout` 顶栏面包屑、公告、账号切换菜单与移动端底部导航。

## 保留的 li 版能力（未覆盖）
- **session-host 独立会话宿主**（后端更新不断线、预构建与在线更新回滚、`webBuildId` 版本广播与 `PanelStatusBanner` 在线更新提示）。
- **li 最新业务功能与页面**：密友 4 级帮收帮种、雪乡围炉、活动中心 `ActivityCenter.vue`、农场 `Dashboard.vue` / `Personal.vue` 等、牧场 `Ranch*.vue` 与完整策略/自动化表单、节气日历 `SolarCalendar.vue` 等。
- `Settings.vue` 保留 li 的完整账号管理/策略/自动化能力，仅对非管理员隐藏全局运行环境、登录设置、推送渠道、QQ 机器人、官方资源同步和版本更新区块，并新增「我的账户」续费卡。

## 后续如需部署到 NAS Docker（本轮未执行）
- 本定制分支暂未改动 `Dockerfile` / `docker-compose*` 与 `tools/record-build.cjs` 等部署链路。
- 部署前需注意：
  1. li 的镜像/在线更新脚本若包含构建指纹校验，需确认定制代码提交后重新构建镜像；
  2. `users.json`、`admin-sessions.json` 存放在 `FARM_DATA_DIR`（`data/` 目录）下，需随 `data` 卷持久化；
  3. 建议在 NAS 先部署独立测试容器验证完整登录、扫码与游戏循环后再考虑正式切换。

## 本地验证记录
- `core`: `tsc --noEmit` 与完整 `tsc` 编译通过。
- `web`: `vue-tsc -b` 类型检查与 `vite build` 生产构建通过。
- 多用户逻辑冒烟测试（配额、跨用户写隔离、持久化会话角色保持、按用户注销、到期拦截与卡密恢复）：5/5 通过。
- 真实 HTTP 端到端集成测试（启动 `startAdminServer` 验证登录、卡密注册、账号隔离、403 管理员守卫、NapCat 字段脱敏、公告读写权限、到期自助续费、禁用踢下线）：10/10 通过。
- li 原版相关单测（账号增删/重启逻辑、SMTP/邮件、系统配置持久化、游历协议等）：81/81 通过。

## 设置页代码组织说明

为便于模块化维护，`web/src/views/Settings.vue` 保留了完整的页面模板（模板内联以便 `vue-tsc` 做模板类型检查）与页面绑定，页面脚本逻辑抽取至 `web/src/views/settings/settings-setup.ts`（`useSettingsPage` 组装入口）及其子模块 `settings-part1.ts`、`settings-part2.ts`（`createSettingsPart1` / `createSettingsPart2`），页面 scoped 样式抽取至 `web/src/views/settings/settings.css`（通过 `<style scoped src>` 引用）。业务逻辑与原单文件实现完全一致。

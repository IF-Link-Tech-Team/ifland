# 🧪 测试范围与覆盖矩阵 (TESTING.md)

> 最后更新：2026-05-19（T05 完成 — Phase 1 全栈闭环）

## 运行命令

| 命令 | 说明 |
|------|------|
| `npm run test` | Vitest 单元测试（当前 42 tests / 5 files） |
| `npm run test:watch` | Vitest 监听模式 |
| `npm run test:e2e` | Playwright E2E 测试（当前 6 tests） |
| `npm run lint` | ESLint 代码检查 |
| `npm run typecheck` | TypeScript 类型检查 |

## 当前覆盖状态

### ✅ 已覆盖

| 模块 | 测试类型 | 文件 | 场景 |
|------|---------|------|------|
| mock_data.json | Vitest | `src/__tests__/mock_data.test.ts` | 数据结构验证（7 tests） |
| 登录 API | Vitest | `src/__tests__/login.test.ts` | 登录校验、Cookie、401/400、免包裹（5 tests） |
| Dashboard API | Vitest | `src/__tests__/dashboard.test.ts` | /api/user/me、invites/received、system/status、Cookie优先于Context（6 tests） |
| 组队 API | Vitest | `src/__tests__/team.test.ts` | 自由人建队、队长邀请、锁位、排他清理、拒绝、改名、改宣言、改状态、离队、自邀拦截、重复邀请拦截、已组队用户拒绝接受邀请、磁盘写入可观测（19 tests） |
| 大屏 API | Vitest | `src/__tests__/screen.test.ts` | /api/screen/teams 无鉴权、/api/system/status 无鉴权、endTime 有效（5 tests） |
| 首页 | Playwright | `e2e/homepage.spec.ts` | 暗黑赛博朋克主题（1 test） |
| 大屏 | Playwright | `e2e/screen.spec.ts` | 无鉴权访问、倒计时、队伍看板、状态分组、跑马灯隐藏（5 tests） |

### ⬜ 待覆盖 (Phase 2-3)

| 任务 | 待测内容 |
|------|---------|
| T06 | 飞书 API 对接、Token 刷新缓存、限流保护 |
| T07 | TOS 头像上传、URL 返回验证 |
| T08 | PWA 安装引导、manifest.json、Service Worker |
| T09 | 生产构建 (`npm run build`)、环境变量完整性 |
| T10 | 代码清理、冗余依赖检查 |

## 核心场景覆盖计划

| 核心路径 | 计划测试类型 | 状态 |
|---------|------------|------|
| 登录流程：Builder号 → Cookie → Dashboard | Vitest (API) + Playwright (E2E) | ✅ API (6 tests) + E2E ⬜ |
| 组队流程：自由人建队 → 邀请 → 接受 → 排他清理 → 权限隔离 | Vitest (API) + Playwright (E2E) | ✅ API (19 tests) + E2E ⬜ |
| 大屏轮询：/screen 无鉴权 → 倒计时 → 队伍看板 | Vitest (API) + Playwright (E2E) | ✅ API (5 tests) + E2E (5 tests) |

## 🔴 人工测试注意事项

| 问题 | 说明 |
|------|------|
| **Chrome 无痕窗口共享 Cookie** | 同一个 Chrome 无痕会话中打开的多个无痕窗口**共享同一 Cookie Jar**，不能作为 4 个独立账号环境。人工多账号测试必须使用：不同浏览器 Profile / 不同浏览器品牌 / Playwright browser contexts（`browser.newContext()`）。 |
| **登录态可信源** | Dashboard 初次加载时以 `GET /api/user/me` 返回结果为准（从 HttpOnly Cookie 解析）。前端 AuthContext 仅作为 UI 状态缓存，不作为鉴权依据。若 `/api/user/me` 返回 401，则跳转 `/login`。 |
| **InviteList 轮询** | 邀请列表每 5 秒自动轮询 `GET /api/team/invites/received`，无需手动刷新页面。 |
| **mock_data.json 可观测** | 每次业务写操作后会自动写回磁盘文件，可在 IDE 或编辑器中直接查看 `src/mocks/mock_data.json` 的变化。 |

## 人类手动验收遗留项

| 遗留项 | 说明 |
|-------|------|
| 排他清理并发场景 | 多个队长同时邀请同一自由人，自由人瞬间接受其中一个，其余 pendingInvites 是否正确清理 |
| PWA iOS 安装引导 | iOS Safari 不支持 `beforeinstallprompt`，需验证引导蒙层是否正常显示 |
| 飞书真实数据同步 | Phase 2 对接后需在飞书表格中手动修改数据，验证前端轮询是否正确刷新 |

## E2E 测试状态

E2E 测试已覆盖 `/screen` 大屏页面的核心功能（无鉴权访问、倒计时、队伍看板、状态分组、跑马灯隐藏）。登录/组队 E2E 场景需 Playwright browser contexts 模拟多账号隔离，建议在 Phase 1 最终验收时补充。

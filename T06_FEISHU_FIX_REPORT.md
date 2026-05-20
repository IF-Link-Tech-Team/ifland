# T06 飞书联调字段解析错误修复报告

## 一、问题概述

在 T06（接入飞书多维表格真实数据源）联调阶段，系统出现了多个字段解析错误，导致登录返回 `[object Object]`、邀请 500 报错、队伍成员数据缺失、界面不刷新等问题。根因是代码假设的字段类型与飞书表格实际字段类型不一致，以及飞书 API 返回的数据格式比文档描述更复杂。

## 二、飞书字段类型对照表

### 用户表 (tbl5YkAzAseTK3jf)

| 字段 | 代码假设类型 | 飞书实际类型 | 差异 |
|------|-------------|-------------|------|
| Builder号 | 数字 (type=2) | **文本 (type=1)** | 写入/搜索格式 |
| 姓名 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 电话 | 文本 (type=1) | 电话号码 (type=13) | ✅ |
| 邮箱 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 头像 | 附件 (type=17) | **文本 (type=1)** | 读取 fallback |
| 角色 | 单选 (type=3) | 单选 (type=3) | ✅ |
| 自我介绍 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 异常标记 | 复选框 (type=7) | **文本 (type=1)** | 读写格式 |
| 所属团队 | 单向关联 (type=18) | 单向关联 (type=18) | ✅ |

### 团队表 (tblQRGwFqW6NBmtO)

| 字段 | 代码假设类型 | 飞书实际类型 | 差异 |
|------|-------------|-------------|------|
| 团队ID | 数字 (type=2) | **文本 (type=1)** | 写入/搜索格式 |
| 队名 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 一句话宣言 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 队长 | 单向关联 (type=18) | 单向关联 (type=18) | ✅ |
| 成员 | 单向关联 (type=18) | 单向关联 (type=18) | ✅ |
| 当前人数 | 数字 (type=2) | 数字 (type=2) | ✅ |
| 受邀名单 | 人员 (type=11) → 改为文本 | **文本 (type=1)** | ✅ (已手动改) |
| 队伍状态 | 单选 (type=3) | 单选 (type=3) | ✅ |
| 异常标记 | 复选框 (type=7) | **文本 (type=1)** | 读写格式 |

### 系统表 (tblir45TrvrH1AHp)

| 字段 | 代码假设类型 | 飞书实际类型 | 差异 |
|------|-------------|-------------|------|
| 全局跑马灯通知 | 文本 (type=1) | 文本 (type=1) | ✅ |
| 比赛结束时间 | 日期 (type=5) | 日期 (type=5) | ✅ |
| 强制解散触发 | 复选框 (type=7) | **文本 (type=1)** | 读取格式 |

## 三、逐项问题与修复

### 3.1 builderId 返回 `[object Object]`

**现象**：`POST /api/auth/login` 返回 `builderId: "[object Object]"`

**根因**：飞书文本字段 (type=1) 返回富文本数组 `[{ type: "text", text: "111" }]`，代码用 `String([{...}])` 产生 `[object Object]`

**修复**：新增 `parseTextField()` 函数，兼容所有飞书文本字段返回格式：
- 纯字符串 `"111"`
- 数字 `111`
- 富文本数组 `[{ type: "text", text: "111" }]`
- 单个对象 `{ text: "111" }`
- null/undefined

### 3.2 团队ID 写入 `TextFieldConvFail`

**现象**：`POST /api/team/invite` 返回 500，飞书报 `TextFieldConvFail`

**根因1**：代码将团队ID按数字字段写入 `Number(3)`，飞书实际是文本字段 (type=1)，不接受数字

**根因2**：代码将异常标记按复选框写入 `true/false`，飞书实际是文本字段，不接受布尔值

**根因3**：空受邀名单写入空数组 `[]`，飞书文本字段不接受数组

**修复**：
- 团队ID写入：传字符串 `"T-003"` 而非数字 `3`
- 异常标记写入：传 `"true"/""` 而非 `true/false`
- 受邀名单清空：传 `""` 而非 `[]`
- 空文本字段不写入（让飞书用默认值）

### 3.3 关联字段解析返回空数组

**现象**：`captainId: ""`, `memberIds: []`

**根因**：飞书关联字段返回多种格式，代码只处理了 `[{ record_id: "recXXX" }]` 数组格式：
- 实际返回 `{ link_record_ids: ["recXXX"] }` 单对象格式 → `parseRelationIds` 返回 `[]`
- 实际返回 `{ record_ids: ["recXXX"], text: "111", type: "text" }` → 也返回 `[]`

**修复**：`parseRelationIds` 新增对象格式处理：
```typescript
if (typeof raw === "object" && raw !== null) {
  if (Array.isArray(obj.record_ids)) return obj.record_ids;
  if (Array.isArray(obj.link_record_ids)) return obj.link_record_ids;
  if (typeof obj.record_id === "string") return [obj.record_id];
}
```

### 3.4 团队ID搜索不匹配

**现象**：111 已在 T-001，但代码认为 111 没有队伍，错误建了新队伍

**根因**：飞书表格中 T-001 的团队ID存的是 `"T-001"`（带前缀），代码 `createTeam` 写入时去掉了 T- 前缀（写 `"001"`），`searchRecords("001")` 找不到 `"T-001"`

**修复**：
- `createTeam` 写入时保留 `T-` 前缀：直接传 `team.teamId`
- `getTeamByTeamId` 搜索时直接用 `teamId`，不再去掉前缀

### 3.5 pendingInvites 逗号拆分失败

**现象**：`[{ type: "text", text: "222,333" }]` 解析为 `["222,333"]` 而非 `["222", "333"]`

**根因**：`parsePendingInvites` 处理数组时提取了 `.text` 但没有对逗号进行拆分

**修复**：`parsePendingInvites` 数组分支最后加 `.flatMap(t => t.split(","))`

### 3.6 Dashboard 界面不刷新

**现象**：222 接受邀请后，111 的界面看不到队伍；切换状态后界面不更新

**根因1**：Dashboard 的 `fetchData` 只在 `refreshKey` 变化时执行，没有自动轮询

**根因2**：飞书 `listRecords` API 有读写一致性延迟，写入后立即 `listRecords` 可能返回旧数据，而 `searchRecords` 返回新数据。Dashboard 用 `/api/screen/teams`（基于 `listRecords`）获取队伍信息

**修复**：
- Dashboard 添加 5 秒自动轮询
- 新增 `/api/team/detail?teamId=xxx` API（基于 `searchRecords`，数据更实时）
- Dashboard 改为调用 `/api/team/detail` 获取队伍详情

### 3.7 邀请名单字段类型不兼容

**现象**：`MultiSelectFieldConvFail`

**根因**：飞书表格中"受邀名单"字段原为"人员"类型 (type=11)，不接受 builderId 字符串

**修复**：手动将飞书表格中"受邀名单"字段从"人员"改为"文本"类型

## 四、飞书 API 数据格式总结

飞书多维表格 API 的数据格式比文档描述更复杂，实际返回包含以下变体：

### 文本字段 (type=1)
- 读取返回：`[{ type: "text", text: "内容" }]` 或纯字符串 `"内容"`
- 写入接受：纯字符串 `"内容"`

### 单选字段 (type=3)
- 读取返回：`{ text: "选项名" }` 或纯字符串 `"选项名"`
- 写入接受：纯字符串 `"选项名"`

### 单向关联字段 (type=18)
- 读取返回格式多样：
  - `[{ record_ids: ["recXXX"], text: "111", type: "text" }]` — 数组中的对象
  - `{ link_record_ids: ["recXXX"] }` — 单对象（无数组包裹）
  - `{ record_ids: ["recXXX"], text: "111" }` — 单对象含 record_ids
  - `["recXXX"]` — 纯字符串数组
- 写入接受：`["recXXX"]` 字符串数组

### 数字字段 (type=2)
- 读取返回：数字
- 写入接受：数字

### 日期字段 (type=5)
- 读取返回：Unix 毫秒时间戳 `1675440000000`
- 写入接受：Unix 毫秒时间戳

## 五、剩余风险点

### 5.1 飞书 listRecords 读写一致性延迟
- `listRecords` 在写入后可能有几秒的缓存延迟
- `searchRecords` 数据更实时
- 大屏 `/screen` 使用 `listRecords`，5 秒轮询可自动修正
- Dashboard 使用 `searchRecords`（通过 `/api/team/detail`），数据更实时

### 5.2 成员名字显示
- Dashboard 中非当前用户的成员只显示 `选手(mid)`，没有真实姓名
- 原因：`/api/team/detail` 只返回 `memberIds`（builderId 列表），不包含姓名
- 改进方向：新增批量查询用户信息的 API，或在 Team 类型中增加成员详情

### 5.3 邀请路由中的建队编号
- `invite/route.ts` 用 `getAllTeams` 计算最大编号来生成新 teamId
- `getAllTeams` 基于 `listRecords`，可能有缓存延迟
- 极端情况下可能生成重复的 teamId
- 改进方向：用飞书自动编号字段，或加唯一性校验

## 六、修改文件清单

| 文件 | 修改内容 |
|------|---------|
| `src/lib/data-source/feishu.ts` | 新增 `parseTextField()`、重写 `parseRelationIds()`（含对象格式）、新增 `formatTeamId()`、修复 `parseCheckbox()`（兼容文本）、修复 `parsePendingInvites()`（逗号拆分）、修复 `parseSelect()`、修复 `parseDate()`、修复所有写入逻辑（团队ID/异常标记/受邀名单格式）、移除调试日志 |
| `src/lib/feishu-client.ts` | `createRecord` 和 `updateRecord` 错误信息包含完整 fields JSON |
| `src/app/dashboard/page.tsx` | 添加 5 秒自动轮询、改用 `/api/team/detail` 获取队伍详情 |
| `src/app/api/team/detail/route.ts` | 新增队伍详情 API（基于 searchRecords） |
| `src/__tests__/data-source.test.ts` | 新增 6 个飞书字段形状测试（URL 匹配 mock 方式） |

---

## 七、飞书 CDN 缓存导致大屏不更新（2025-05-21 修复）

### 7.1 问题

队长在 Dashboard 修改队伍状态后，大屏 `/screen` 5 秒轮询始终返回旧状态值，无法看到更新。

### 7.2 根因

飞书多维表格所有读取 API 都存在 CDN 缓存：

| API | 缓存层级 | 典型延迟 | 写入后立即读取 |
|-----|---------|---------|--------------|
| `GET /records` (listRecords) | CDN + 应用层 | 10~30 秒 | ❌ 返回旧值 |
| `POST /records/search` (searchRecords) | CDN + 应用层 | 10~30 秒 | ❌ 连续调用返回旧值 |
| `GET /records/{id}` (getRecord) | 应用层 | 5~15 秒 | ❌ 连续调用返回旧值 |

缓存 Key = API 路径 + 参数签名。相同参数的连续请求命中缓存，写入后短时间内无法读到新值。飞书官方无"强一致"读取方式。

### 7.3 修复方案：乐观写入缓存 + 时间戳双保险

**核心思路**：写入飞书成功后，将新值同时写入服务端内存缓存；读取时用缓存覆盖飞书返回的旧值。

**改动文件**：

| 文件 | 修改内容 |
|------|---------|
| `src/lib/data-source/feishu.ts` | 新增 `writeCache` Map；`updateTeamStatus` 成功后写入缓存；`getAllTeams` 读取飞书数据后用缓存覆盖旧值（60 秒过期自动清理） |
| `src/lib/feishu-client.ts` | `listRecords` URL 添加 `?t=Date.now()` 时间戳参数，让每次请求缓存 Key 不同，尽可能绕过 CDN 缓存 |

**关键代码**：

```typescript
// feishu.ts — 写入缓存
private writeCache = new Map<string, { status: string; updatedAt: number }>();

async updateTeamStatus(teamId: string, status: string): Promise<void> {
  // ... 飞书 updateRecord ...
  this.writeCache.set(teamId, { status, updatedAt: Date.now() });
}

async getAllTeams(): Promise<Team[]> {
  const records = await this.client.listRecords(this.appToken, this.teamTableId);
  const teams = await Promise.all(records.map((record) => this.mapTeam(record)));

  // 用内存缓存覆盖飞书旧值
  const now = Date.now();
  for (const team of teams) {
    const cached = this.writeCache.get(team.teamId);
    if (cached && now - cached.updatedAt < 60000) {
      team.status = cached.status as Team["status"];
    }
  }

  // 清理过期缓存（超过 60 秒，飞书缓存应已过期）
  for (const [teamId, cached] of this.writeCache) {
    if (now - cached.updatedAt >= 60000) {
      this.writeCache.delete(teamId);
    }
  }

  return teams;
}
```

```typescript
// feishu-client.ts — 时间戳参数
const url = `.../records?page_size=100&t=${Date.now()}...`;
```

### 7.4 测试结果

5 次写入-读取端到端测试，100% 数据一致：

```
Write T-001 → "开发中"     → Read: T-001 "开发中" ✅
Write T-002 → "Demo提交"   → Read: T-002 "Demo提交" ✅
Write T-001 → "头脑风暴中"  → Read: T-001 "头脑风暴中" ✅
Write T-001 → "Demo提交"   → Read: T-001 "Demo提交" ✅
Write T-002 → "头脑风暴中"  → Read: T-002 "头脑风暴中" ✅
```

### 7.5 设计考量

- **实时性**：写入成功即缓存，下次轮询（5 秒内）必拿到新值
- **数据一致性**：缓存只是飞书旧值的"补丁"，飞书缓存过期后自动回归飞书数据
- **重启安全**：服务重启缓存清空，最多 30 秒后飞书缓存过期自动恢复
- **过期清理**：60 秒后自动清理缓存条目，避免长期不一致
- **零额外 API 调用**：不增加任何飞书 API 请求量
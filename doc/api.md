### 配置项

| 属性名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| `name` | string | 否 | `'appEnvNotify'` | 命名空间，挂载为 `fastify[name]` |
| `prefix` | string | 否 | `'/api/v1/env-notify'` | 路由前缀 |
| `createAuthenticate` | function | 否 | `() => []` | 管理端路由的 `onRequest` 钩子数组 |
| `sseHeartbeatMs` | number | 否 | `15000` | SSE 心跳间隔（毫秒） |
| `recentLimit` | number | 否 | `100` | 每个频道保留的最近事件数 |

### 插件接口

`fastify.appEnvNotify.services.notify`：

| 方法 | 说明 |
|------|------|
| `publish({ appName, env, secretKey, version, backend, action })` | 向 `appName:env` 频道广播事件 |
| `subscribe(appName, env, handler)` | 订阅频道，返回退订函数 |
| `listRecent({ appName, env })` | 查询最近事件列表 |

事件结构：`{ type, appName, env, secretKey, version, backend, createdAt }`；`type` 当前为 `env-changed`。

### HTTP 接口

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| `GET` | `{prefix}/events` | token（可选，query） | `Accept: text/event-stream` 时建立 SSE 长连接；否则返回最近事件 JSON |
| `GET` | `{prefix}/events/recent` | 管理端 | 查询最近变更事件 |

#### 请求与响应要点

| 接口 | 请求 | 成功响应 |
|------|------|----------|
| `GET /events` | query：`appName`（必填）、`env`（默认 dev）、`token`；header：`Accept: text/event-stream` | SSE 流：`event: env-changed`，`data` 为事件 JSON；非 SSE 时返回 `data: [event...]` |
| `GET /events/recent` | query：`appName`（必填）、`env`（默认 dev） | `data: [event...]` |

SSE 路由返回 `text/event-stream` 并调用 `reply.hijack()`，因此不声明 response schema；文档完整性测试中显式豁免该路由。

### 实现说明

- 事件源为进程内 EventEmitter，适合单实例部署；多实例需注入外部消息总线后由各实例调用 `publish`。
- 心跳注释行 `: heartbeat` 用于保持连接；客户端断开时自动清理定时器与订阅。

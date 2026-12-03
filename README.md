# fastify-app-env-notify

### 描述

应用中心环境变量变更通知插件：SSE 推送

### 安装

```shell
npm i --save @kne/fastify-app-env-notify
```

### 概述

#### 项目概述

`@kne/fastify-app-env-notify` 是应用中心环境变量变更的推送插件。密钥写入、回滚、删除后广播 `env-changed` 事件，子应用收到事件后重新拉取配置，无需重启进程。

#### 核心特性

- **频道隔离**：EventEmitter 按 `appName:env` 组织频道，一个应用的变更不会推送给另一个应用。
- **SSE 推送**：`GET {prefix}/events` 建立长连接，先回放最近事件再实时推送；内置心跳。
- **EventSource 兼容**：原生 EventSource 不能带请求头，支持 `?token=<accessToken>` 传参。
- **最近事件查询**：非 SSE 请求同一路径返回 JSON；`GET {prefix}/events/recent` 供管理端查看。
- **后端无关**：事件由 `fastify-app-secrets` 的写操作统一发出，带 `backend` 标识。

#### 基本用法

```javascript
await fastify.register(require('@kne/fastify-app-env-notify'), {
  sseHeartbeatMs: 15000,
  recentLimit: 100
});
await fastify.register(require('@kne/fastify-app-secrets'), {
  backend: 'infisical',
  infisical: { clientId, clientSecret, projectId }
});

// 子应用：收到事件后重新拉配置
const source = new EventSource(
  `/api/v1/env-notify/events?appName=demo&env=prod&token=${accessToken}`
);
source.addEventListener('env-changed', () => {
  return fetch('/api/v1/env-distribution/env/resolve?env=prod', {
    headers: { authorization: `Bearer ${accessToken}` }
  });
});
```

#### 使用场景

1. 密钥轮换后让子应用即时生效，避免等待重启或轮询。
2. 与 `@kne/fastify-app-env-distribution` 配套，运行时刷新进程内配置。
3. 管理端查看最近变更事件；多实例部署时可用 `publish` 服务接入外部消息总线。


### 示例

### API

#### 配置项

| 属性名 | 类型 | 必填 | 默认值 | 说明 |
|--------|------|------|--------|------|
| `name` | string | 否 | `'appEnvNotify'` | 命名空间，挂载为 `fastify[name]` |
| `prefix` | string | 否 | `'/api/v1/env-notify'` | 路由前缀 |
| `createAuthenticate` | function | 否 | `() => []` | 管理端路由的 `onRequest` 钩子数组 |
| `sseHeartbeatMs` | number | 否 | `15000` | SSE 心跳间隔（毫秒） |
| `recentLimit` | number | 否 | `100` | 每个频道保留的最近事件数 |

#### 插件接口

`fastify.appEnvNotify.services.notify`：

| 方法 | 说明 |
|------|------|
| `publish({ appName, env, secretKey, version, backend, action })` | 向 `appName:env` 频道广播事件 |
| `subscribe(appName, env, handler)` | 订阅频道，返回退订函数 |
| `listRecent({ appName, env })` | 查询最近事件列表 |

事件结构：`{ type, appName, env, secretKey, version, backend, createdAt }`；`type` 当前为 `env-changed`。

#### HTTP 接口

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| `GET` | `{prefix}/events` | token（可选，query） | `Accept: text/event-stream` 时建立 SSE 长连接；否则返回最近事件 JSON |
| `GET` | `{prefix}/events/recent` | 管理端 | 查询最近变更事件 |

##### 请求与响应要点

| 接口 | 请求 | 成功响应 |
|------|------|----------|
| `GET /events` | query：`appName`（必填）、`env`（默认 dev）、`token`；header：`Accept: text/event-stream` | SSE 流：`event: env-changed`，`data` 为事件 JSON；非 SSE 时返回 `data: [event...]` |
| `GET /events/recent` | query：`appName`（必填）、`env`（默认 dev） | `data: [event...]` |

SSE 路由返回 `text/event-stream` 并调用 `reply.hijack()`，因此不声明 response schema；文档完整性测试中显式豁免该路由。

#### 实现说明

- 事件源为进程内 EventEmitter，适合单实例部署；多实例需注入外部消息总线后由各实例调用 `publish`。
- 心跳注释行 `: heartbeat` 用于保持连接；客户端断开时自动清理定时器与订阅。

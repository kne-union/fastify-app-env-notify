### 项目概述

`@kne/fastify-app-env-notify` 是应用中心环境变量变更的推送插件。密钥写入、回滚、删除后广播 `env-changed` 事件，子应用收到事件后重新拉取配置，无需重启进程。

### 核心特性

- **频道隔离**：EventEmitter 按 `appName:env` 组织频道，一个应用的变更不会推送给另一个应用。
- **SSE 推送**：`GET {prefix}/events` 建立长连接，先回放最近事件再实时推送；内置心跳。
- **EventSource 兼容**：原生 EventSource 不能带请求头，支持 `?token=<accessToken>` 传参。
- **最近事件查询**：非 SSE 请求同一路径返回 JSON；`GET {prefix}/events/recent` 供管理端查看。
- **后端无关**：事件由 `fastify-app-secrets` 的写操作统一发出，带 `backend` 标识。

### 基本用法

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

### 使用场景

1. 密钥轮换后让子应用即时生效，避免等待重启或轮询。
2. 与 `@kne/fastify-app-env-distribution` 配套，运行时刷新进程内配置。
3. 管理端查看最近变更事件；多实例部署时可用 `publish` 服务接入外部消息总线。

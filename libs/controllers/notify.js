const fp = require('fastify-plugin');
const { success, obj, event } = require('../schema/response');

const str = description => ({ type: 'string', description });

module.exports = fp(async (fastify, options) => {
  const { services } = fastify[options.name];
  const prefix = options.prefix || '/api/v1/env-notify';
  const auth = typeof options.createAuthenticate === 'function' ? options.createAuthenticate() : [];

  /** SSE：密钥变更推送，子应用收到后重新调 env/resolve 拉新值（无需重启） */
  fastify.get(
    `${prefix}/events`,
    {
      schema: {
        tags: ['应用中心-环境通知'],
        summary: '订阅环境变量变更事件（SSE）',
        description: 'Accept: text/event-stream 时建立 SSE 长连接并立即回放最近事件；否则返回最近事件 JSON。原生 EventSource 无法带请求头，支持 ?token=<accessToken> 方式认证。该路由返回 text/event-stream，不声明 response schema 以避免干扰序列化。',
        query: {
          type: 'object',
          required: ['appName'],
          properties: {
            appName: str('应用 name'),
            env: str('环境 slug，默认 dev'),
            token: str('accessToken（可选，query 形式，用于 EventSource）')
          }
        }
      }
    },
    async (request, reply) => {
      if (!request.headers.accept || !request.headers.accept.includes('text/event-stream')) {
        return { data: services.notify.listRecent({ appName: request.query.appName, env: request.query.env }) };
      }
      const { appName, env = 'dev' } = request.query;
      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      const send = event => {
        reply.raw.write(`id: ${Date.now()}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      };
      for (const event of services.notify.listRecent({ appName, env })) {
        send(event);
      }
      const unsubscribe = services.notify.subscribe(appName, env, send);
      const heartbeat = setInterval(() => reply.raw.write(': heartbeat\n\n'), options.sseHeartbeatMs || 15000);
      request.raw.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    }
  );

  fastify.get(
    `${prefix}/events/recent`,
    {
      onRequest: auth,
      schema: {
        tags: ['应用中心-环境通知'],
        summary: '查询最近的变更事件',
        description: '返回该应用/环境最近的环境变量变更事件，数量由 recentLimit 控制',
        query: {
          type: 'object',
          required: ['appName'],
          properties: { appName: str('应用 name'), env: str('环境 slug，默认 dev') }
        },
        response: success('最近变更事件列表', obj('响应', {
          data: { type: 'array', description: '事件列表', items: event }
        }))
      }
    },
    async request => ({ data: services.notify.listRecent({ appName: request.query.appName, env: request.query.env }) })
  );
});

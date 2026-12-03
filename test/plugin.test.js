const { expect } = require('chai');
const Fastify = require('fastify');

describe('fastify-app-env-notify plugin', function () {
  this.timeout(30000);
  let fastify;

  beforeEach(async () => {
    fastify = Fastify({ logger: false });
    await fastify.register(require('..'), { sseHeartbeatMs: 60000 });
    await fastify.ready();
  });

  afterEach(async () => {
    await fastify.close();
  });

  it('publish 后订阅者收到事件，listRecent 可查', async () => {
    let received = null;
    const unsubscribe = fastify.appEnvNotify.services.notify.subscribe('demo', 'dev', event => { received = event; });
    await fastify.appEnvNotify.services.notify.publish({ appName: 'demo', env: 'dev', secretKey: 'K', version: 2 });
    expect(received).to.not.equal(null);
    expect(received.type).to.equal('env-changed');
    expect(received.secretKey).to.equal('K');
    const recent = fastify.appEnvNotify.services.notify.listRecent({ appName: 'demo', env: 'dev' });
    expect(recent.length).to.equal(1);
    unsubscribe();
    await fastify.appEnvNotify.services.notify.publish({ appName: 'demo', env: 'dev', secretKey: 'K2' });
    expect(received.secretKey).to.equal('K');
  });

  it('按 appName:env 隔离频道', async () => {
    let prodEvents = 0;
    fastify.appEnvNotify.services.notify.subscribe('demo', 'prod', () => { prodEvents += 1; });
    await fastify.appEnvNotify.services.notify.publish({ appName: 'demo', env: 'dev', secretKey: 'K' });
    expect(prodEvents).to.equal(0);
    expect(fastify.appEnvNotify.services.notify.listRecent({ appName: 'demo', env: 'prod' }).length).to.equal(0);
  });

  it('普通 GET 返回最近事件列表（非 SSE）', async () => {
    await fastify.appEnvNotify.services.notify.publish({ appName: 'demo', env: 'dev', secretKey: 'K' });
    const res = await fastify.inject({ method: 'GET', url: '/api/v1/env-notify/events?appName=demo&env=dev' });
    expect(res.statusCode).to.equal(200);
    expect(res.json().data.length).to.equal(1);
  });
});

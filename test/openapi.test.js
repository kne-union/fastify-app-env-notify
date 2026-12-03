const { expect } = require('chai');
const Fastify = require('fastify');

/** 按《fastify业务插件开发指南》OpenAPI 文档规范检查全部路由 */
describe('@kne/fastify-app-env-notify OpenAPI 文档完整性', () => {
  it('should declare tags, summary, response and parameter descriptions for JSON routes', async () => {
    const fastify = Fastify({ logger: false });
    const routes = [];
    fastify.addHook('onRoute', route => route.method !== 'HEAD' && routes.push(route));

    await fastify.register(require('..'));
    await fastify.ready();

    const sseRoutes = ['GET /api/v1/env-notify/events'];
    const missing = [];
    const checkProps = (where, schema) => {
      if (!schema) return;
      [].concat(schema.oneOf || [], schema.anyOf || [], schema).forEach(item => {
        Object.entries(item.properties || {}).forEach(([key, prop]) => {
          if (!prop.description) missing.push(`${where}.${key}`);
          if (prop.type === 'object') checkProps(`${where}.${key}`, prop);
        });
      });
    };
    routes.forEach(route => {
      const { schema = {} } = route;
      const name = `${route.method} ${route.url}`;
      if (!(schema.tags && schema.tags.length)) missing.push(`${name} tags`);
      if (!schema.summary) missing.push(`${name} summary`);
      if (!sseRoutes.includes(name) && !(schema.response && schema.response[200] && schema.response[200].description)) {
        missing.push(`${name} response`);
      }
      checkProps(`${name} body`, schema.body);
      checkProps(`${name} query`, schema.querystring || schema.query);
      checkProps(`${name} params`, schema.params);
    });

    await fastify.close();
    expect(routes.length).to.equal(2);
    expect(missing).to.deep.equal([]);
  });
});

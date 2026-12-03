const fp = require('fastify-plugin');
const { EventEmitter } = require('node:events');

module.exports = fp(async (fastify, options) => {
  const hub = new EventEmitter();
  hub.setMaxListeners(0);
  fastify[options.name].hub = hub;

  const recent = [];
  const recentLimit = options.recentLimit || 100;

  const channelKey = ({ appName, env }) => `${appName}:${env || 'dev'}`;

  /** 密钥变更时发布事件：写入最近事件队列 + 广播给订阅方 */
  const publish = async ({ appName, env = 'dev', secretKey = null, version = null } = {}) => {
    if (!appName) {
      return null;
    }
    const event = {
      type: 'env-changed',
      appName,
      env,
      secretKey,
      version,
      at: new Date().toISOString()
    };
    recent.push(event);
    if (recent.length > recentLimit) {
      recent.splice(0, recent.length - recentLimit);
    }
    hub.emit(channelKey(event), event);
    hub.emit('all', event);
    return event;
  };

  const subscribe = (appName, env, listener) => {
    const channel = channelKey({ appName, env });
    hub.on(channel, listener);
    return () => hub.off(channel, listener);
  };

  const listRecent = ({ appName, env } = {}) => {
    if (!appName) {
      return [...recent];
    }
    const channel = channelKey({ appName, env });
    return recent.filter(item => channelKey(item) === channel);
  };

  Object.assign(fastify[options.name].services, {
    notify: { publish, subscribe, listRecent }
  });
});

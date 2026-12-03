/** 响应 schema 仅用于 OpenAPI 文档：字段可空、对象允许额外字段，避免序列化改变实际输出 */

const str = description => ({ type: 'string', nullable: true, description });
const num = description => ({ type: 'number', nullable: true, description });
const bool = description => ({ type: 'boolean', nullable: true, description });
const any = description => ({ description });
const obj = (description, properties) => ({
  type: 'object',
  nullable: true,
  additionalProperties: true,
  description,
  properties: properties || {}
});
const success = (description, schema) => ({
  200: Object.assign({}, schema || { type: 'object', additionalProperties: true }, { description })
});
const empty = description => success(description || '操作成功，返回空对象');

const event = obj('环境变更事件', {
  type: str('事件类型，如 env-changed'),
  appName: str('应用名称'),
  env: str('环境 slug'),
  secretKey: str('发生变化的密钥名'),
  version: num('新版本号'),
  backend: str('密钥来源：platform / infisical'),
  createdAt: any('事件产生时间')
});

module.exports = { str, num, bool, any, obj, success, empty, event };

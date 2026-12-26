import { createHash } from 'node:crypto';
import { HttpError } from '../utils/httpError.js';
import { protect, reveal, safeFields, safeUrl } from './credentialService.js';

const schema = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const bodyTypes = new Set(['json', 'xml', 'raw', 'form-urlencoded', 'form-data']);
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const secret = /authorization|cookie|token|secret|password|api[-_]?key/i;

function invalid(message) { throw new HttpError(400, message); }
function text(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) invalid(`${label} must be text up to ${max} characters.`);
  return value.trim();
}
function description(value, max = 500) {
  if (value === undefined || value === null) return '';
  if (value && typeof value === 'object' && !Array.isArray(value)) value = value.content;
  if (typeof value !== 'string' || value.length > max) invalid(`Description must be text up to ${max} characters.`);
  return value.trim();
}
function keyValue(value, label) {
  if (value === undefined || value === null) return {};
  const entries = Array.isArray(value) ? value.filter((entry) => entry && entry.disabled !== true).map((entry) => {
    if (typeof entry.key !== 'string' || !entry.key) invalid(`${label} keys must be text.`);
    return [entry.key, entry.value ?? ''];
  }) : value instanceof Map ? [...value] : value && typeof value === 'object' ? Object.entries(value) : invalid(`${label} must be an object or an array.`);
  const result = {};
  for (const [key, item] of entries) {
    if (typeof key !== 'string' || !key || key === '__proto__' || key === 'constructor' || key === 'prototype') invalid(`${label} keys must be valid text.`);
    if (typeof item !== 'string' && typeof item !== 'number' && typeof item !== 'boolean') invalid(`${label} values must be simple values.`);
    Object.defineProperty(result, key, { value: String(item), enumerable: true, configurable: true, writable: true });
  }
  return result;
}
function pairs(value) { return Object.entries(keyValue(value, 'Values')).map(([key, item]) => ({ key, value: item })); }
function urlValue(value) {
  if (typeof value === 'string') return text(value, 'URL', 4096);
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('A request URL is required.');
  if (typeof value.raw === 'string' && value.raw.trim()) return text(value.raw, 'URL', 4096);
  let host = value.host;
  if (Array.isArray(host)) host = host.join('.');
  if (typeof host !== 'string' || !host) invalid('A request URL is required.');
  const protocol = typeof value.protocol === 'string' ? `${value.protocol}://` : '';
  let path = value.path;
  if (Array.isArray(path)) path = path.join('/');
  if (path !== undefined && typeof path !== 'string') invalid('Invalid URL path.');
  if (value.port !== undefined && !/^\d+$/.test(String(value.port))) invalid('Invalid URL port.');
  const port = value.port === undefined ? '' : `:${value.port}`;
  const query = pairs(value.query).map(({ key, value: item }) => `${encodeURIComponent(key)}=${encodeURIComponent(item)}`).join('&');
  const hash = typeof value.hash === 'string' ? `#${value.hash}` : '';
  return text(`${protocol}${host}${port}${path ? `/${path.replace(/^\/+/, '')}` : ''}${query ? `?${query}` : ''}${hash}`, 'URL', 4096);
}
function authValue(value) {
  if (value === undefined || value === null || value.type === 'noauth') return { type: 'none' };
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Invalid authentication.');
  const values = keyValue(value[value.type], 'Authentication');
  if (value.type === 'bearer') return { type: 'bearer', bearer: values.token || '' };
  if (value.type === 'basic') return { type: 'basic', basicUsername: values.username || '', basicPassword: values.password || '' };
  if (value.type === 'apikey') return { type: 'api-key', apiKeyName: values.key || '', apiKeyValue: values.value || '', apiKeyLocation: values.in === 'query' ? 'query' : 'header' };
  if (value.type === 'none') return { type: 'none' };
  invalid('Unsupported authentication type.');
}
function exportAuth(value) {
  if (!value || value.type === 'none') return undefined;
  if (value.type === 'bearer') return { type: 'bearer', bearer: [{ key: 'token', value: value.bearer || '' }] };
  if (value.type === 'basic') return { type: 'basic', basic: [{ key: 'username', value: value.basicUsername || '' }, { key: 'password', value: value.basicPassword || '' }] };
  if (value.type === 'api-key') return { type: 'apikey', apikey: [{ key: 'key', value: value.apiKeyName || '' }, { key: 'value', value: value.apiKeyValue || '' }, { key: 'in', value: value.apiKeyLocation || 'header' }] };
  invalid('Unsupported authentication type.');
}
function bodyValue(body) {
  if (!body || body.disabled) return { body: '', bodyType: 'json' };
  if (body.mode === 'raw') {
    const language = body.options?.raw?.language;
    return { body: typeof body.raw === 'string' ? body.raw : '', bodyType: language === 'json' ? 'json' : language === 'xml' ? 'xml' : 'raw' };
  }
  if (body.mode === 'urlencoded') return { body: body.urlencoded?.filter((entry) => entry && entry.disabled !== true).map((entry) => ({ key: text(entry.key, 'Body key', 200), value: String(entry.value ?? '') })) || [], bodyType: 'form-urlencoded' };
  if (body.mode === 'formdata') return { body: body.formdata?.filter((entry) => entry && entry.disabled !== true).map((entry) => {
    const key = text(entry.key, 'Body key', 200);
    if (entry.type === 'file') invalid('File bodies cannot be imported without file contents.');
    return { key, value: String(entry.value ?? '') };
  }) || [], bodyType: 'form-data' };
  if (body.mode === 'none') return { body: '', bodyType: 'json' };
  invalid('Unsupported request body format.');
}
function exportBody(request) {
  if (request.body === undefined || request.body === null || request.body === '') return undefined;
  if (request.bodyType === 'form-urlencoded' || request.bodyType === 'form-data') {
    const entries = Array.isArray(request.body) ? request.body : pairs(request.body);
    return request.bodyType === 'form-data' ? { mode: 'formdata', formdata: entries } : { mode: 'urlencoded', urlencoded: entries };
  }
  if (request.bodyType && !bodyTypes.has(request.bodyType)) invalid('Unsupported request body format.');
  return { mode: 'raw', raw: typeof request.body === 'string' ? request.body : JSON.stringify(request.body), options: { raw: { language: request.bodyType === 'json' ? 'json' : request.bodyType === 'xml' ? 'xml' : 'text' } } };
}
function folderId(path) { return createHash('sha256').update(JSON.stringify(path)).digest('hex').slice(0, 24); }

function postmanScript(item) {
  const events = Array.isArray(item.event) ? item.event : [];
  const script = events.filter((event) => event?.listen === 'test' && event.script).flatMap((event) => Array.isArray(event.script.exec) ? event.script.exec : typeof event.script.exec === 'string' ? [event.script.exec] : []).join('\n');
  if (script.length > 12000) invalid('Test script must be text up to 12000 characters.');
  return script;
}

export function importPostman(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !data.info || typeof data.info !== 'object' || !Array.isArray(data.item)) invalid('A Postman v2.1 collection with info and item is required.');
  if (data.info.schema !== schema) invalid('Only Postman collection schema v2.1 is supported.');
  const name = text(data.info.name, 'Collection name', 100);
  const folders = [];
  const requests = [];
  function visit(items, path = []) {
    if (path.length >= 50) invalid('Folders are nested too deeply.');
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) invalid('Invalid Postman item.');
      if (own(item, 'item')) {
        if (!Array.isArray(item.item)) invalid('A Postman folder must contain an item array.');
        const folderName = text(item.name, 'Folder name', 100);
        const next = [...path, folderName];
        const parentId = path.length ? folderId(path) : null;
        if (folders.some((folder) => folder._id === folderId(next))) invalid('Duplicate folder names are not allowed at the same level.');
        folders.push({ _id: folderId(next), name: folderName, parentId });
        visit(item.item, next);
      } else {
        if (!item.request || typeof item.request !== 'object' && typeof item.request !== 'string') invalid('A Postman request is required.');
        const request = typeof item.request === 'string' ? { url: item.request } : item.request;
        const method = String(request.method || 'GET').toUpperCase();
        if (!methods.has(method)) invalid('Unsupported HTTP method.');
        const requestName = text(item.name, 'Request name', 200);
        const url = urlValue(request.url);
        const params = keyValue(request.url?.query, 'Parameters');
        if (typeof request.url === 'string' || request.url?.raw) {
          const raw = typeof request.url === 'string' ? request.url : request.url.raw;
          try { for (const [key, value] of new URL(raw).searchParams) if (!own(params, key)) params[key] = value; } catch { /* Postman URL variables may not be parseable URLs. */ }
        }
        const headers = keyValue(request.header, 'Headers');
        requests.push({ name: requestName, method, url, params, headers, ...bodyValue(request.body), authentication: authValue(request.auth || data.auth), description: description(request.description ?? item.description, 5000), ...(postmanScript(item) && { script: postmanScript(item) }), ...(Array.isArray(item['nexprobe.assertions']) && { assertions: item['nexprobe.assertions'] }), ...(path.length && { folderId: folderId(path), folderPath: path }) });
      }
    }
  }
  visit(data.item);
  const collection = { name, description: description(data.info.description), folders };
  const result = { collection, requests };
  Object.defineProperties(result, { name: { value: name }, description: { value: collection.description }, folders: { value: folders } });
  return result;
}

export function exportPostman(collection, requests = []) {
  if (!collection || typeof collection !== 'object' || !Array.isArray(requests)) invalid('A collection and request array are required.');
  const name = text(collection.name, 'Collection name', 100);
  const folders = collection.folders || [];
  if (!Array.isArray(folders)) invalid('Folders must be an array.');
  const nodes = new Map();
  const childFolders = new Map();
  const folderRequests = new Map();
  const root = [];
  const folderKey = (folder) => String(folder?._id || folder?.id || '');
  for (const folder of folders) {
    const key = folderKey(folder);
    if (!key || nodes.has(key)) invalid('Folder identifiers must be unique.');
    nodes.set(key, { folder, item: { name: text(folder.name, 'Folder name', 100), item: [] } });
  }
  for (const [key, { folder, item }] of nodes) {
    const parent = folder.parentId ? String(folder.parentId) : '';
    if (parent && !nodes.has(parent)) invalid('Folder parent not found.');
    if (parent === key) invalid('Folders cannot contain themselves.');
    const children = childFolders.get(parent) || [];
    children.push(key);
    childFolders.set(parent, children);
    if (!parent) root.push(item);
  }
  function attach(key, ancestors = new Set()) {
    if (ancestors.has(key)) invalid('Folders cannot contain cycles.');
    ancestors.add(key);
    for (const child of childFolders.get(key) || []) {
      nodes.get(key).item.item.push(nodes.get(child).item);
      attach(child, new Set(ancestors));
    }
  }
  for (const key of childFolders.get('') || []) attach(key);
  for (const [key] of nodes) {
    if (!(childFolders.get('') || []).includes(key)) {
      let current = key; const seen = new Set();
      while (current && !seen.has(current)) { seen.add(current); current = nodes.get(current).folder.parentId ? String(nodes.get(current).folder.parentId) : ''; }
      if (current) invalid('Folders cannot contain cycles.');
    }
  }
  for (const request of requests) {
    if (!request || typeof request !== 'object') invalid('Invalid request.');
    const method = String(request.method || 'GET').toUpperCase();
    if (!methods.has(method)) invalid('Unsupported HTTP method.');
    const url = urlValue(request.url);
    const params = pairs(request.params);
    const headers = pairs(request.headers);
    const requestItem = {
      name: text(request.name, 'Request name', 200),
      ...(request.script && { event: [{ listen: 'test', script: { type: 'text/javascript', exec: request.script.split('\n') } }] }),
      ...(request.assertions?.length && { 'nexprobe.assertions': request.assertions }),
      request: { method, url: params.length ? { raw: url, query: params } : url, header: headers, ...(request.description && { description: description(request.description, 5000) }), ...(request.authentication && request.authentication.type !== 'none' && { auth: exportAuth(request.authentication) }), ...(exportBody(request) && { body: exportBody(request) }) },
    };
    const folder = request.folderId ? String(request.folderId) : '';
    if (folder && !nodes.has(folder)) invalid('Request folder not found.');
    if (folder) { const items = folderRequests.get(folder) || []; items.push(requestItem); folderRequests.set(folder, items); } else root.push(requestItem);
  }
  for (const [key, items] of folderRequests) nodes.get(key).item.item.push(...items);
  return { info: { name, ...(collection.description && { description: description(collection.description) }), schema }, item: root };
}

export function generateDocumentation(collection, requests = []) {
  if (!collection || typeof collection !== 'object' || !Array.isArray(requests)) invalid('A collection and request array are required.');
  const lines = [`# ${text(collection.name, 'Collection name', 100)}`, ''];
  if (collection.description) lines.push(description(collection.description), '');
  const folderMap = new Map((collection.folders || []).map((folder) => [String(folder._id || folder.id), folder]));
  function folderPath(id, seen = new Set()) {
    if (!id || !folderMap.has(String(id))) return [];
    if (seen.has(String(id))) invalid('Folders cannot contain cycles.');
    seen.add(String(id));
    const folder = folderMap.get(String(id));
    return [...folderPath(folder.parentId, seen), folder.name];
  }
  for (const folder of collection.folders || []) lines.push(`${'#'.repeat(Math.min(folderPath(folder._id || folder.id).length + 1, 6))} ${folder.name}`, '');
  for (const request of requests) {
    const folder = request.folderId ? folderPath(request.folderId) : [];
    lines.push(`${'#'.repeat(Math.min(folder.length + 2, 6))} ${request.name}`, '', `**${request.method}** \`${safeUrl(request.url)}\``, '');
    if (request.description) lines.push(description(request.description, 5000), '');
    const params = safeFields(keyValue(request.params, 'Parameters'));
    const headers = safeFields(keyValue(request.headers, 'Headers'), request.authentication);
    for (const [label, fields] of [['Parameters', params], ['Headers', headers]]) {
      if (Object.keys(fields).length) lines.push(`**${label}:**`, '', ...Object.entries(fields).map(([key, value]) => `- \`${key}\`: ${value}`), '');
    }
    if (request.authentication?.type && request.authentication.type !== 'none') lines.push(`**Authentication:** ${request.authentication.type}`, '');
    if (request.body !== undefined && request.body !== null && request.body !== '') {
      const sample = safeBody(request.body);
      if (sample) lines.push('**Sample body:**', '', '```' + (request.bodyType === 'xml' ? 'xml' : request.bodyType === 'json' ? 'json' : ''), sample, '```', '');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}

function safeBody(value) {
  if (Array.isArray(value)) return JSON.stringify(value.map((entry) => entry && typeof entry === 'object' && 'key' in entry && secret.test(entry.key) ? { ...entry, value: '[REDACTED]' } : safeValue(entry)), null, 2);
  if (value && typeof value === 'object') return JSON.stringify(safeValue(value), null, 2);
  if (typeof value !== 'string') return '';
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null ? JSON.stringify(safeValue(parsed), null, 2) : value;
  } catch { /* XML and raw strings are handled below. */ }
  return value.replace(/(<([A-Za-z_][\w.-]*)\b[^>]*>)([^<]*)(<\/\2\s*>)/gi, (all, start, key, contents, end) => secret.test(key) ? `${start}[REDACTED]${end}` : all)
    .replace(/\b([\w.-]+)(\s*=\s*)(["'])(.*?)\3/g, (all, key, equals, quote, contents) => secret.test(key) ? `${key}${equals}${quote}[REDACTED]${quote}` : all)
    .replace(/\b([\w.-]+)(\s*[:=]\s*)([^\s&,;]+)/g, (all, key, separator) => secret.test(key) ? `${key}${separator}[REDACTED]` : all);
}
function safeValue(value) {
  if (Array.isArray(value)) return value.map(safeValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, secret.test(key) ? '[REDACTED]' : safeValue(item)]));
}

export function environmentFields(body = {}, previous) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('Environment details are required.');
  if (!previous && typeof body.name !== 'string') invalid('An environment name is required.');
  const name = own(body, 'name') ? text(body.name, 'Environment name', 100) : previous?.name;
  if (own(body, 'variables') && body.variables !== undefined) {
    const value = body.variables;
    if (!Array.isArray(value) && (!value || typeof value !== 'object' || value instanceof Map)) invalid('Variables must be an array or object.');
    const entries = Array.isArray(value) ? value : Object.entries(value).map(([key, entry]) => entry && typeof entry === 'object' ? { key, ...entry } : { key, value: entry });
    const seen = new Set();
    const variables = entries.map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) invalid('Each variable must have a key.');
      const key = text(entry.key, 'Variable key', 200);
      if (seen.has(key)) invalid('Variable keys must be unique.');
      seen.add(key);
      const secret = entry.secret ?? entry.isSecret ?? entry.type === 'secret' ?? false;
      if (typeof secret !== 'boolean') invalid('Variable secret flags must be boolean.');
      if (entry.disabled !== undefined && typeof entry.disabled !== 'boolean') invalid('Variable disabled flags must be boolean.');
      if (entry.value !== undefined && typeof entry.value !== 'string' && typeof entry.value !== 'number' && typeof entry.value !== 'boolean') invalid('Variable values must be simple values.');
      const old = previous?.variables?.find?.((item) => item.key === key);
      const retained = entry.value === undefined || entry.value === '' && secret && old?.secret;
      const value = retained ? old?.value ?? '' : String(entry.value ?? '');
      const variable = { key, value: secret ? protect(value) : value, secret, ...(entry.disabled !== undefined && { disabled: entry.disabled }) };
      return variable;
    });
    return { name, variables };
  }
  return { name, ...(previous && { variables: previous.variables || [] }), ...(!previous && { variables: [] }) };
}

export function publicEnvironment(environment) {
  if (!environment) return environment;
  const data = typeof environment.toObject === 'function' ? environment.toObject() : { ...environment };
  data.variables = (data.variables || []).map((variable) => {
    const item = typeof variable.toObject === 'function' ? variable.toObject() : { ...variable };
    if (item.secret) item.value = '';
    return item;
  });
  return data;
}

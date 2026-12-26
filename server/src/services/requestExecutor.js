import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import { randomBytes } from 'node:crypto';

const methods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const maxRedirects = 5;
const maxSize = 5 * 1024 * 1024;

export function isPrivateIP(value) {
  const ip = value.replace(/^\[|\]$/g, '');
  if (net.isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 88 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) || (a === 203 && b === 0);
  }
  if (net.isIP(ip) !== 6) return true;
  const [address] = ip.toLowerCase().split('%');
  if (ip.includes('%')) return true;
  const parts = address.split('::');
  const expand = (part) => part ? part.split(':').flatMap((item) => item.includes('.') ? [parseInt(item.split('.')[0], 10) * 256 + parseInt(item.split('.')[1], 10), parseInt(item.split('.')[2], 10) * 256 + parseInt(item.split('.')[3], 10)] : [parseInt(item, 16)]) : [];
  const left = expand(parts[0]);
  const right = expand(parts[1]);
  const groups = parts.length === 2 ? [...left, ...Array(8 - left.length - right.length).fill(0), ...right] : left;
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    return isPrivateIP([groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.'));
  }
  if (groups[0] < 0x2000 || groups[0] >= 0x4000) return true;
  return (groups[0] === 0x2001 && (groups[1] === 0 || groups[1] === 2 || (groups[1] >= 0x10 && groups[1] <= 0x1f) || groups[1] === 0xdb8)) ||
    groups[0] === 0x2002 || (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0);
}

export function validateURL(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw new Error();
    if (isPrivateIP(url.hostname) && net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Cannot access private or reserved addresses.');
    return url;
  } catch (error) {
    if (error.message.startsWith('Cannot access')) throw error;
    throw new Error('Enter a valid HTTP or HTTPS URL without embedded credentials.');
  }
}

export async function resolveAndValidateHost(hostname, lookup = dns.promises.lookup) {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host)) {
    if (isPrivateIP(host)) throw new Error('Cannot access private or reserved addresses.');
    return [host];
  }
  try {
    const records = await lookup(host, { all: true, verbatim: true });
    if (!records.length) throw new Error();
    if (records.some(({ address }) => isPrivateIP(address))) throw new Error('Cannot access private or reserved addresses.');
    return records.map(({ address }) => address);
  } catch (error) {
    if (error.message.startsWith('Cannot access')) throw error;
    throw new Error('Could not resolve the hostname.');
  }
}

function setHeader(headers, name, value) {
  const existing = Object.keys(headers).find((key) => key.toLowerCase() === name.toLowerCase());
  if (existing) delete headers[existing];
  headers[name] = value;
}

function safeHeaders(source = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('Headers must be an object.');
  const result = {};
  for (const [key, value] of Object.entries(source)) {
    if (!key || !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key) || typeof value !== 'string' || /[\r\n]/.test(value)) throw new Error('Invalid request header.');
    if (['host', 'connection', 'proxy-authorization', 'proxy-connection', 'transfer-encoding', 'content-length', 'expect'].includes(key.toLowerCase())) throw new Error(`Header ${key} is not allowed.`);
    setHeader(result, key, value);
  }
  return result;
}

function pairs(value) {
  if (Array.isArray(value)) return value.filter((item) => item && item.key && !item.disabled).map((item) => [item.key, item.value ?? '']);
  if (value && typeof value === 'object') return Object.entries(value).filter(([key]) => key);
  return [];
}

function within(promise, milliseconds) {
  let timer;
  const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Request timed out.')), milliseconds); });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

export function validateXml(value) {
  if (typeof value !== 'string' || !value.trim().startsWith('<') || !value.trim().endsWith('>')) throw new Error('Request body is not valid XML.');
  const stack = [];
  let roots = 0;
  const tokens = value.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/gi, '');
  for (const match of tokens.matchAll(/<((?:"[^"]*"|'[^']*'|[^'">])+)>|([^<]+)/g)) {
    if (match[2]) { if (!stack.length && match[2].trim()) throw new Error('Request body is not valid XML.'); continue; }
    const tag = match[1].trim();
    if (tag.startsWith('/')) {
      const name = tag.slice(1).trim();
      if (stack.pop() !== name) throw new Error('Request body is not valid XML.');
    } else {
      const name = tag.match(/^([A-Za-z_][\w.:-]*)/)?.[1];
      if (!name) throw new Error('Request body is not valid XML.');
      if (!stack.length && ++roots > 1) throw new Error('Request body is not valid XML.');
      if (!tag.endsWith('/')) stack.push(name);
    }
  }
  if (stack.length || roots !== 1) throw new Error('Request body is not valid XML.');
}

export function buildRequest({ method = 'GET', url, headers = {}, params = {}, body = null, bodyType = 'json', authentication = {} }) {
  if (!methods.has(String(method).toUpperCase())) throw new Error('Unsupported HTTP method.');
  const target = validateURL(url);
  for (const [key, value] of pairs(params)) target.searchParams.append(key, String(value));
  const outgoing = safeHeaders(headers);
  const auth = authentication || {};
  if (auth.type === 'bearer' && auth.bearer) setHeader(outgoing, 'Authorization', `Bearer ${auth.bearer}`);
  if (auth.type === 'basic') setHeader(outgoing, 'Authorization', `Basic ${Buffer.from(`${auth.basicUsername || ''}:${auth.basicPassword || ''}`).toString('base64')}`);
  if (auth.type === 'api-key' && auth.apiKeyName) {
    if (auth.apiKeyLocation === 'query') target.searchParams.set(auth.apiKeyName, auth.apiKeyValue || '');
    else setHeader(outgoing, auth.apiKeyName, auth.apiKeyValue || '');
  }
  let data;
  const verb = String(method).toUpperCase();
  if (body !== null && body !== undefined && body !== '' && !['GET', 'HEAD'].includes(verb)) {
    if (bodyType === 'json') {
      try { data = typeof body === 'string' ? JSON.stringify(JSON.parse(body)) : JSON.stringify(body); } catch { throw new Error('Request body is not valid JSON.'); }
      if (!Object.keys(outgoing).some((key) => key.toLowerCase() === 'content-type')) setHeader(outgoing, 'Content-Type', 'application/json');
    } else if (bodyType === 'form-urlencoded') {
      const values = typeof body === 'string' ? new URLSearchParams(body) : new URLSearchParams(pairs(body).map(([key, value]) => [key, String(value)]));
      data = values.toString();
      setHeader(outgoing, 'Content-Type', 'application/x-www-form-urlencoded');
    } else if (bodyType === 'form-data') {
      const boundary = `nexprobe-${randomBytes(16).toString('hex')}`;
      const parts = [];
      const values = typeof body === 'string' ? JSON.parse(body) : pairs(body);
      if (!Array.isArray(values)) throw new Error('Multipart data must contain key and value fields.');
      for (const entry of values) {
        const [key, value] = Array.isArray(entry) ? entry : [entry.key, entry.value];
        if (!key) continue;
        const file = value && typeof value === 'object' && value.file;
        if (file && (typeof file.data !== 'string' || typeof file.name !== 'string')) throw new Error('Invalid multipart file.');
        const filename = file ? file.name.replace(/["\r\n]/g, '_') : null;
        parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${String(key).replace(/["\r\n]/g, '_')}"${filename ? `; filename="${filename}"` : ''}\r\n${filename ? `Content-Type: ${String(file.type || 'application/octet-stream').replace(/[\r\n]/g, '')}\r\n` : ''}\r\n`));
        parts.push(file ? Buffer.from(file.data, 'base64') : Buffer.from(String(value ?? '')));
        parts.push(Buffer.from('\r\n'));
      }
      parts.push(Buffer.from(`--${boundary}--\r\n`));
      data = Buffer.concat(parts);
      setHeader(outgoing, 'Content-Type', `multipart/form-data; boundary=${boundary}`);
    } else if (bodyType === 'xml') {
      validateXml(body);
      data = body;
      if (!Object.keys(outgoing).some((key) => key.toLowerCase() === 'content-type')) setHeader(outgoing, 'Content-Type', 'application/xml');
    } else {
      data = typeof body === 'string' ? body : JSON.stringify(body);
      if (!Object.keys(outgoing).some((key) => key.toLowerCase() === 'content-type')) setHeader(outgoing, 'Content-Type', 'text/plain');
    }
  }
  if (data !== undefined && Buffer.byteLength(data) > 5 * 1024 * 1024) throw new Error('Request body is too large (max 5MB).');
  if (data !== undefined) setHeader(outgoing, 'Content-Length', String(Buffer.byteLength(data)));
  return { method: verb, url: target, headers: outgoing, data, authentication: auth };
}

export async function executeRequest(method, url, headers = {}, body = null, timeout = 30000, options = {}) {
  const { lookup = dns.promises.lookup, transport = { http, https }, params = {}, bodyType = 'json', authentication = {} } = options;
  const prepared = buildRequest({ method, url, headers, body, params, bodyType, authentication });
  let current = prepared.url;
  let verb = prepared.method;
  let outgoing = prepared.headers;
  let data = prepared.data;
  const started = Date.now();

  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const remaining = timeout - (Date.now() - started);
    if (remaining <= 0) throw new Error('Request timed out.');
    const addresses = await within(resolveAndValidateHost(current.hostname, lookup), remaining);
    const result = await new Promise((resolve, reject) => {
      const client = current.protocol === 'https:' ? transport.https : transport.http;
      const request = client.request({
        method: verb, hostname: addresses[0], port: current.port || undefined,
        path: `${current.pathname}${current.search}`, headers: { Host: current.host, ...outgoing },
        ...(current.protocol === 'https:' && { servername: net.isIP(current.hostname.replace(/^\[|\]$/g, '')) ? undefined : current.hostname }),
        ...(current.protocol === 'https:' && !net.isIP(current.hostname.replace(/^\[|\]$/g, '')) && { rejectUnauthorized: true }),
      }, (response) => {
        const chunks = [];
        let size = 0;
        response.on('data', (chunk) => {
          size += chunk.length;
          if (size > maxSize) { reject(new Error('Response too large (max 5MB).')); response.destroy(); request.destroy(); return; }
          chunks.push(chunk);
        });
        response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString('utf8'), size }));
        response.on('error', () => reject(new Error('The response stream failed.')));
      });
      const timer = setTimeout(() => { reject(new Error('Request timed out.')); request.destroy(); }, Math.max(1, timeout - (Date.now() - started)));
      request.on('close', () => clearTimeout(timer));
      request.on('error', (error) => { clearTimeout(timer); reject(new Error(`Request failed: ${error.message}`)); });
      if (data !== undefined) request.write(data);
      request.end();
    });
    if ([301, 302, 303, 307, 308].includes(result.status) && result.headers.location) {
      if (redirects === maxRedirects) throw new Error('Too many redirects (maximum 5).');
      const next = validateURL(new URL(result.headers.location, current).href);
      if (next.origin !== current.origin) {
        outgoing = { ...outgoing };
        for (const header of ['authorization', 'cookie', 'proxy-authorization']) {
          for (const key of Object.keys(outgoing)) if (key.toLowerCase() === header) delete outgoing[key];
        }
        if (authentication.type === 'api-key' && authentication.apiKeyLocation !== 'query') {
          for (const key of Object.keys(outgoing)) if (key.toLowerCase() === authentication.apiKeyName?.toLowerCase()) delete outgoing[key];
        }
      }
      if ((result.status === 303 && verb !== 'HEAD') || ((result.status === 301 || result.status === 302) && verb === 'POST')) {
        verb = 'GET';
        data = undefined;
        outgoing = { ...outgoing };
        for (const key of Object.keys(outgoing)) if (['content-length', 'content-type'].includes(key.toLowerCase())) delete outgoing[key];
      }
      current = next;
      continue;
    }
    return { ...result, time: Date.now() - started };
  }
}

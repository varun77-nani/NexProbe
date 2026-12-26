import { Worker } from 'node:worker_threads';

export function pathValue(value, path) {
  if (!path || path === '$') return value;
  const normalized = path.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '.$1');
  return normalized.split('.').reduce((current, key) => current && Object.hasOwn(current, key) ? current[key] : undefined, value);
}

export function assertionsFor(response, assertions = []) {
  if (!Array.isArray(assertions) || assertions.length > 50) throw new Error('Assertions must be an array of at most 50 entries.');
  let json;
  try { json = JSON.parse(response.body); } catch { json = undefined; }
  return assertions.map((item) => {
    if (item.operator === 'matches' && (typeof item.expected !== 'string' || item.expected.length > 100 || /\([^)]*[+*][^)]*\)[+*{]|\([^)]*\|[^)]*\)[+*{]/.test(item.expected))) throw new Error('Assertion regular expressions must be at most 100 characters and cannot use nested repetition.');
    const source = item.source || 'status';
    const expected = item.expected ?? item.value;
    let actual;
    if (source === 'status') actual = response.status;
    else if (source === 'header') actual = Object.entries(response.headers || {}).find(([key]) => key.toLowerCase() === String(item.path || '').toLowerCase())?.[1];
    else if (source === 'body') actual = pathValue(json, item.path);
    else if (source === 'text') actual = response.body;
    else throw new Error(`Unsupported assertion source: ${source}`);
    const op = item.operator || 'equals';
    const passed = op === 'exists' ? actual !== undefined && actual !== null : op === 'contains' ? String(actual ?? '').includes(String(expected)) : op === 'matches' ? new RegExp(expected).test(String(actual ?? '').slice(0, 10000)) : op === 'equals' ? String(actual) === String(expected) : op === 'lessThan' ? Number(actual) < Number(expected) : op === 'greaterThan' ? Number(actual) > Number(expected) : false;
    return { name: item.name || `${source} ${item.path || ''}`.trim(), passed, actual: actual === undefined ? null : actual, expected: expected ?? null };
  });
}

export function runScript(script, response, { timeout = 1000, memory = 16 } = {}) {
  if (typeof script !== 'string' || script.length > 12000) return Promise.reject(new Error('Scripts must be text up to 12000 characters.'));
  if (!script.trim()) return Promise.resolve([]);
  const source = `
    const { parentPort, workerData } = require('node:worker_threads');
    const vm = require('node:vm');
    const data = workerData;
    const results = [];
    const record = (item) => { if (results.length >= 50) throw new Error('Maximum 50 tests exceeded.'); results.push(item); };
    try {
      const context = vm.createContext({ bridge: { record, data: JSON.stringify({ status: data.status, headers: data.headers, time: data.time, body: data.body }) } }, { codeGeneration: { strings: false, wasm: false } });
      new vm.Script(\`(() => {
        const bridge = globalThis.bridge; delete globalThis.bridge;
        const data = JSON.parse(bridge.data);
        const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
        const expect = (actual) => ({ to: {
          equal: (value) => { if (!equal(actual,value)) throw new Error('Values differ'); },
          eql: (value) => { if (!equal(actual,value)) throw new Error('Values differ'); },
          include: (value) => { if (!String(actual).includes(String(value))) throw new Error('Value does not include ' + String(value)); },
          have: { property: (key) => { if (actual == null || !Object.prototype.hasOwnProperty.call(actual,key)) throw new Error('Missing property ' + key); } },
          be: { get true() { if (actual !== true) throw new Error('Expected true'); return true; }, get false() { if (actual !== false) throw new Error('Expected false'); return true; }, above: (value) => { if (!(actual > value)) throw new Error('Value not above ' + value); }, below: (value) => { if (!(actual < value)) throw new Error('Value not below ' + value); } }
        } });
        const response = { code: data.status, status: data.status, headers: data.headers, responseTime: data.time, text: () => data.body, json: () => JSON.parse(data.body), to: { have: { status: (expected) => { if (data.status !== expected) throw new Error('Unexpected status'); }, header: (name) => { if (!Object.keys(data.headers || {}).some((key) => key.toLowerCase() === String(name).toLowerCase())) throw new Error('Missing header'); } } } };
        const pm = { response, expect, test: (name, fn) => { try { fn(); bridge.record({ name: String(name), passed: true }); } catch (error) { bridge.record({ name: String(name), passed: false, message: String(error.message).slice(0,200) }); } } };
        const assert = { equal: (a,b) => { if (!equal(a,b)) throw new Error('Values differ'); }, strictEqual: (a,b) => { if (a !== b) throw new Error('Values differ'); }, ok: (value) => { if (!value) throw new Error('Assertion failed.'); } };
        globalThis.pm = pm; globalThis.expect = expect; globalThis.assert = assert; globalThis.response = response; globalThis.console = { log() {}, warn() {}, error() {} };
      })()\`).runInContext(context);
      new vm.Script(data.script, { filename: 'user-test.js' }).runInContext(context, { timeout: 750, breakOnSigint: true });
      parentPort.postMessage({ results });
    } catch (error) { parentPort.postMessage({ error: String(error.message).slice(0,200) }); }
  `;
  return new Promise((resolve, reject) => {
    const worker = new Worker(source, { eval: true, workerData: { ...response, script }, resourceLimits: { maxOldGenerationSizeMb: memory, maxYoungGenerationSizeMb: 4, codeRangeSizeMb: 16, stackSizeMb: 2 } });
    let finished = false;
    const finish = (error, result) => { if (finished) return; finished = true; clearTimeout(timer); if (error) reject(error); else resolve(result); };
    const timer = setTimeout(() => { finish(new Error('Test script timed out.')); worker.terminate(); }, timeout);
    worker.once('message', (data) => { finish(data.error ? new Error(data.error) : null, data.results); worker.terminate(); });
    worker.once('error', (error) => { finish(new Error(String(error.message).slice(0, 200))); });
    worker.once('exit', (code) => { if (!finished) finish(new Error(`Test script exited (${code}).`)); });
  });
}

export function performanceSummary(results) {
  const times = results.filter((item) => item.time !== undefined).map((item) => item.time).sort((a,b) => a-b);
  const percentile = (fraction) => times.length ? times[Math.min(times.length - 1, Math.ceil(times.length * fraction) - 1)] : null;
  return { iterations: results.length, successful: results.filter((item) => item.status >= 200 && item.status < 400).length, failed: results.filter((item) => !item.status || item.status >= 400).length, min: times[0] ?? null, max: times.at(-1) ?? null, average: times.length ? Math.round(times.reduce((a,b) => a+b, 0) / times.length) : null, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), results };
}

export async function runPerformance(config, execute, { iterations = 10, concurrency = 1 } = {}) {
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 100 || !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 10) throw new Error('Iterations must be 1–100 and concurrency 1–10.');
  const results = [];
  let index = 0;
  async function next() {
    while (index < iterations) {
      const position = index++;
      const start = Date.now();
      try { const response = await execute(config); results[position] = { status: response.status, time: Date.now() - start }; }
      catch (error) { results[position] = { status: null, time: Date.now() - start, error: error.message }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, iterations) }, next));
  return performanceSummary(results);
}

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatJson, formatXml, responseFormat, responseStatus } from '../src/utils/response.js';

test('HTTP status descriptions distinguish response categories and explain common codes', () => {
  for (const [code, label, category, className] of [
    [200, '200 OK', '2xx Success', 'status-2xx'],
    [201, '201 Created', '2xx Success', 'status-2xx'],
    [304, '304 Not Modified', '3xx Redirection', 'status-3xx'],
    [400, '400 Bad Request', '4xx Client Error', 'status-4xx'],
    [401, '401 Unauthorized', '4xx Client Error', 'status-4xx'],
    [404, '404 Not Found', '4xx Client Error', 'status-4xx'],
    [422, '422 Unprocessable Content', '4xx Client Error', 'status-4xx'],
    [500, '500 Internal Server Error', '5xx Server Error', 'status-5xx'],
  ]) {
    const result = responseStatus(code);
    assert.equal(result.label, label);
    assert.equal(result.category, category);
    assert.equal(result.className, className);
    assert.ok(result.explanation.length > 10);
  }
});

test('unknown HTTP statuses retain their category and invalid statuses remain neutral', () => {
  assert.deepEqual(responseStatus(499), {
    label: '499 Unknown Status',
    category: '4xx Client Error',
    className: 'status-4xx',
    explanation: 'The server reported a problem with the request.',
  });
  assert.equal(responseStatus('599').category, '5xx Server Error');
  assert.equal(responseStatus(103).category, '1xx Informational');
  assert.deepEqual(responseStatus(600), {
    label: '600 Custom Status',
    category: '',
    className: 'status-neutral',
    explanation: 'The server returned a non-standard HTTP status code.',
  });
  for (const value of [undefined, null, 0, 1000, 'oops']) {
    assert.equal(responseStatus(value).label, 'Status unavailable');
    assert.equal(responseStatus(value).className, 'status-neutral');
  }
});

test('JSON request and response formatting reports malformed input clearly', () => {
  assert.deepEqual(formatJson('{"ok":true}'), { valid: true, format: 'json', text: '{\n  "ok": true\n}' });
  assert.match(formatJson('{bad').message, /Invalid JSON/);
  assert.match(responseFormat('{bad', {}, { valid: false, message: 'Response declares JSON but its body is malformed.' }).message, /malformed/);
  assert.equal(responseFormat('plain', {}).format, null);
});

test('XML formatting preserves mixed content, namespaces, CDATA and reports invalid markup', () => {
  const xml = '<root xmlns:x="urn:test"><x:item key="a">hello <b>there</b> friend</x:item><empty/></root>';
  const formatted = formatXml(xml);
  assert.equal(formatted.valid, true);
  assert.match(formatted.text, /  <x:item key="a">hello <b>there<\/b> friend<\/x:item>/);
  assert.match(formatted.text, /  <empty\/>/);
  assert.equal(formatXml('<root><![CDATA[<not-markup>]]></root>').text, '<root><![CDATA[<not-markup>]]></root>');
  assert.equal(formatXml('<root><![CDATA[&raw;]]></root>').valid, true);
  assert.equal(formatXml('<root><item></root>').valid, false);
  assert.equal(formatXml('<root key="a" key="b"/>').valid, false);
  assert.equal(formatXml('<root>&unknown;</root>').valid, false);
  assert.equal(responseFormat('<root><item></root>', { 'Content-Type': 'application/xml' }).valid, false);
});

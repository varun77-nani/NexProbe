import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatJson, formatXml, responseFormat } from '../src/utils/response.js';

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

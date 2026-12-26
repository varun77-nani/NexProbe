export function formatJson(value) {
  try { return { valid: true, format: 'json', text: JSON.stringify(JSON.parse(value), null, 2) }; }
  catch (error) { return { valid: false, format: 'json', text: value, message: `Invalid JSON: ${error.message}` }; }
}

function xmlTokens(value) {
  const tokens = [];
  const entities = new Set(['amp', 'lt', 'gt', 'apos', 'quot']);
  let position = 0;
  while (position < value.length) {
    if (value[position] !== '<') {
      const next = value.indexOf('<', position);
      const end = next < 0 ? value.length : next;
      tokens.push({ text: value.slice(position, end) });
      position = end;
      continue;
    }
    if (value.startsWith('<!--', position)) {
      const end = value.indexOf('-->', position + 4);
      if (end < 0) throw new Error('Unterminated XML comment.');
      tokens.push({ text: value.slice(position, end + 3), special: true });
      position = end + 3;
      continue;
    }
    if (value.startsWith('<![CDATA[', position)) {
      const end = value.indexOf(']]>', position + 9);
      if (end < 0) throw new Error('Unterminated CDATA section.');
      tokens.push({ text: value.slice(position, end + 3), content: true });
      position = end + 3;
      continue;
    }
    if (value.startsWith('<?', position)) {
      const end = value.indexOf('?>', position + 2);
      if (end < 0) throw new Error('Unterminated XML processing instruction.');
      tokens.push({ text: value.slice(position, end + 2), special: true });
      position = end + 2;
      continue;
    }
    if (value.startsWith('<!', position)) {
      if (!/^<!DOCTYPE\s/i.test(value.slice(position))) throw new Error('Invalid XML declaration.');
      let end = position + 9;
      let quote = '';
      let bracket = 0;
      for (; end < value.length; end++) {
        const char = value[end];
        if (quote) { if (char === quote) quote = ''; continue; }
        if (char === '"' || char === "'") quote = char;
        else if (char === '[') bracket++;
        else if (char === ']') bracket--;
        else if (char === '>' && !bracket) break;
      }
      if (end === value.length) throw new Error('Unterminated XML document type.');
      const declaration = value.slice(position, end + 1);
      for (const match of declaration.matchAll(/<!ENTITY\s+([A-Za-z_][\w.:-]*)\s+(?=["'])/gi)) entities.add(match[1]);
      tokens.push({ text: declaration, special: true });
      position = end + 1;
      continue;
    }
    let end = position + 1;
    let quote = '';
    for (; end < value.length; end++) {
      const char = value[end];
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    if (end === value.length) throw new Error('Unterminated XML tag.');
    const text = value.slice(position, end + 1);
    const tag = text.slice(1, -1).trim();
    const closing = tag.startsWith('/');
    const match = (closing ? tag.slice(1) : tag).match(/^([A-Za-z_][\w.:-]*)/);
    if (!match) throw new Error('Invalid XML tag.');
    const name = match[1];
    if (closing && tag.slice(1).trim() !== name) throw new Error('Invalid closing XML tag.');
    const self = !closing && tag.endsWith('/');
    if (!closing) {
      let attributes = tag.slice(name.length).trim();
      if (self) attributes = attributes.slice(0, -1).trim();
      const seen = new Set();
      while (attributes) {
        const match = attributes.match(/^([A-Za-z_][\w.:-]*)\s*=\s*(["'])/);
        if (!match || seen.has(match[1])) throw new Error('Invalid or duplicate XML attribute.');
        seen.add(match[1]);
        const end = attributes.indexOf(match[2], match[0].length);
        if (end < 0 || attributes.slice(match[0].length, end).includes('<')) throw new Error('Invalid XML attribute value.');
        attributes = attributes.slice(end + 1).trim();
      }
    }
    tokens.push({ text, name, closing, self, tag: true });
    position = end + 1;
  }
  for (const token of tokens) {
    if (token.special || token.content) continue;
    for (const entity of token.text.matchAll(/&([^; \t\r\n<]+);?/g)) {
      if (entity[0].endsWith(';') && (entities.has(entity[1]) || /^#(?:\d+|x[\da-f]+)$/i.test(entity[1]))) continue;
      throw new Error('Invalid or undeclared XML entity.');
    }
  }
  return tokens;
}

export function formatXml(value) {
  try {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Enter an XML document.');
    const tokens = xmlTokens(value);
    const stack = [];
    const roots = [];
    const mixed = new Set();
    for (const token of tokens) {
      if (token.tag) {
        if (token.closing) {
          const open = stack.pop();
          if (open?.name !== token.name) throw new Error(`Unexpected closing XML tag: ${token.name}.`);
          token.open = open;
        } else {
          if (!stack.length) roots.push(token.name);
          if (!token.self) stack.push(token);
        }
      } else if (!token.special && token.text.trim()) {
        if (!stack.length) throw new Error('Text cannot appear outside the XML root.');
        mixed.add(stack.at(-1));
      }
    }
    if (stack.length) throw new Error(`Unclosed XML tag: ${stack.at(-1).name}.`);
    if (roots.length !== 1) throw new Error('XML must contain exactly one root element.');
    const lines = [];
    let depth = 0;
    const open = [];
    for (let index = 0; index < tokens.length; index++) {
      const token = tokens[index];
      if (token.tag && token.closing) {
        depth--;
        if (open.some((item) => mixed.has(item))) {
          lines[lines.length - 1] += token.text;
          open.pop();
          continue;
        }
        open.pop();
        lines.push(`${'  '.repeat(depth)}${token.text}`);
      } else if (token.tag) {
        if (open.some((item) => mixed.has(item))) lines[lines.length - 1] += token.text;
        else lines.push(`${'  '.repeat(depth)}${token.text}`);
        if (!token.self) { depth++; open.push(token); }
      } else if (token.special) {
        lines.push(`${'  '.repeat(depth)}${token.text}`);
      } else if (token.text.trim()) {
        if (token.content || mixed.has(open.at(-1))) lines[lines.length - 1] += token.text;
        else lines.push(`${'  '.repeat(depth)}${token.text.trim()}`);
      }
    }
    return { valid: true, format: 'xml', text: lines.join('\n') };
  } catch (error) { return { valid: false, format: 'xml', text: value, message: `Invalid XML: ${error.message}` }; }
}

export function responseFormat(body, headers = {}, fallback) {
  const raw = typeof body === 'string' ? body : body == null ? '' : JSON.stringify(body);
  const type = Object.entries(headers).find(([key]) => key.toLowerCase() === 'content-type')?.[1] || '';
  const format = /(?:application|text)\/(?:[^/]+\+)?json/i.test(type) ? 'json' : /(?:application|text)\/(?:[^/]+\+)?xml/i.test(type) ? 'xml' : /^\s*[\[{]/.test(raw) ? 'json' : /^\s*<\?xml|^\s*<(?!html\b)[A-Za-z_]/i.test(raw) ? 'xml' : null;
  if (!format) return { text: raw, format: null };
  if (!raw.trim()) return { text: raw, format, valid: true };
  const result = format === 'json' ? formatJson(raw) : formatXml(raw);
  if (fallback?.valid === false) return { ...result, valid: false, message: fallback.message || result.message };
  return result;
}

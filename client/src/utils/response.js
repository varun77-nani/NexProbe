const httpStatuses = {
  100: ['Continue', 'The server received the request headers and is ready for the request body.'],
  101: ['Switching Protocols', 'The server agreed to switch protocols.'],
  102: ['Processing', 'The server is processing the request.'],
  103: ['Early Hints', 'The server sent preliminary response headers.'],
  200: ['OK', 'The request succeeded.'],
  201: ['Created', 'The request succeeded and a resource was created.'],
  202: ['Accepted', 'The request was accepted for processing, but processing may not be complete.'],
  203: ['Non-Authoritative Information', 'The response contains information modified by an intermediary.'],
  204: ['No Content', 'The request succeeded and there is no response body.'],
  205: ['Reset Content', 'The request succeeded; the client should reset the current view.'],
  206: ['Partial Content', 'The response contains the requested portion of the resource.'],
  207: ['Multi-Status', 'The response contains results for multiple operations.'],
  208: ['Already Reported', 'The response avoids repeating previously reported members.'],
  226: ['IM Used', 'The response contains changes applied to the resource.'],
  300: ['Multiple Choices', 'Multiple representations are available for this resource.'],
  301: ['Moved Permanently', 'The resource has moved to a new permanent URL.'],
  302: ['Found', 'The resource is temporarily available at another URL.'],
  303: ['See Other', 'The response directs the client to retrieve another URL.'],
  304: ['Not Modified', 'The cached resource has not changed.'],
  305: ['Use Proxy', 'The response specifies a proxy for accessing the resource.'],
  307: ['Temporary Redirect', 'Repeat the request at another URL using the same method.'],
  308: ['Permanent Redirect', 'Repeat future requests at the new URL using the same method.'],
  400: ['Bad Request', 'The server could not process the request. Check its syntax and parameters.'],
  401: ['Unauthorized', 'Valid authentication credentials are required.'],
  402: ['Payment Required', 'This status is reserved for future use and may indicate a payment-related condition.'],
  403: ['Forbidden', 'The server understood the request but refused access.'],
  404: ['Not Found', 'The requested resource could not be found. Check the URL.'],
  405: ['Method Not Allowed', 'The resource does not support this HTTP method.'],
  406: ['Not Acceptable', 'The server cannot provide a response matching the requested formats.'],
  407: ['Proxy Authentication Required', 'Authentication with the proxy is required.'],
  408: ['Request Timeout', 'The server timed out while waiting for the request.'],
  409: ['Conflict', 'The request conflicts with the current state of the resource.'],
  410: ['Gone', 'The resource is no longer available and is likely permanently removed.'],
  411: ['Length Required', 'The server requires a Content-Length header.'],
  412: ['Precondition Failed', 'A condition supplied in the request was not met.'],
  413: ['Content Too Large', "The request body exceeds the server's size limit."],
  414: ['URI Too Long', "The request URL exceeds the server's length limit."],
  415: ['Unsupported Media Type', 'The server does not support the request body format.'],
  416: ['Range Not Satisfiable', 'The requested range cannot be provided.'],
  417: ['Expectation Failed', "The server cannot meet the request's Expect header."],
  418: ["I'm a Teapot", 'The server declined this request with a playful status code.'],
  421: ['Misdirected Request', 'The request was sent to a server unable to produce a response for it.'],
  422: ['Unprocessable Content', 'The server understood the request but could not process its content.'],
  423: ['Locked', 'The requested resource is locked.'],
  424: ['Failed Dependency', 'The request failed because a dependent operation failed.'],
  425: ['Too Early', 'The server is unwilling to process a request that might be replayed.'],
  426: ['Upgrade Required', 'The client must switch to a different protocol.'],
  428: ['Precondition Required', 'The server requires a conditional request.'],
  429: ['Too Many Requests', 'The rate limit was exceeded. Wait before retrying.'],
  431: ['Request Header Fields Too Large', 'One or more request headers are too large.'],
  451: ['Unavailable For Legal Reasons', 'The resource is unavailable for legal reasons.'],
  500: ['Internal Server Error', 'The server encountered an unexpected error.'],
  501: ['Not Implemented', 'The server does not support the functionality required by the request.'],
  502: ['Bad Gateway', 'The server received an invalid response from an upstream server.'],
  503: ['Service Unavailable', 'The server is temporarily unable to handle the request.'],
  504: ['Gateway Timeout', 'An upstream server did not respond in time.'],
  505: ['HTTP Version Not Supported', 'The server does not support the requested HTTP version.'],
  506: ['Variant Also Negotiates', 'The server has a content negotiation configuration error.'],
  507: ['Insufficient Storage', 'The server cannot store the information needed to complete the request.'],
  508: ['Loop Detected', 'The server detected an infinite loop while processing the request.'],
  510: ['Not Extended', 'The server requires additional extensions to process the request.'],
  511: ['Network Authentication Required', 'Authentication is required to access the network.'],
};

const statusCategories = {
  1: ['1xx Informational', 'status-neutral', 'The server returned an informational response.'],
  2: ['2xx Success', 'status-2xx', 'The server reported a successful response.'],
  3: ['3xx Redirection', 'status-3xx', 'The server returned a redirection response.'],
  4: ['4xx Client Error', 'status-4xx', 'The server reported a problem with the request.'],
  5: ['5xx Server Error', 'status-5xx', 'The server reported an error while handling the request.'],
};

export function responseStatus(value) {
  const valid = (typeof value === 'number' && Number.isInteger(value) || typeof value === 'string' && /^\d{3}$/.test(value)) && Number(value) >= 100 && Number(value) <= 999;
  if (!valid) return { label: 'Status unavailable', category: '', className: 'status-neutral', explanation: 'No valid HTTP status code was received.' };
  const code = Number(value);
  if (code > 599) return { label: `${code} Custom Status`, category: '', className: 'status-neutral', explanation: 'The server returned a non-standard HTTP status code.' };
  const [category, className, fallback] = statusCategories[Math.floor(code / 100)];
  const [text, explanation] = httpStatuses[code] || ['Unknown Status', fallback];
  return { label: `${code} ${text}`, category, className, explanation };
}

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

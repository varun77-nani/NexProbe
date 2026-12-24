import https from 'https';
import http from 'http';
import { URL } from 'url';
import dns from 'dns';
import { promisify } from 'util';

const dnsResolve4 = promisify(dns.resolve4);
const dnsResolve6 = promisify(dns.resolve6);

const isPrivateIP = (ip) => {
  const ipv4Patterns = [
    /^127\./, // Loopback
    /^0\./, // Current network
    /^10\./, // Private
    /^172\.(1[6-9]|2[0-9]|3[01])\./, // Private
    /^192\.168\./, // Private
    /^169\.254\./, // Link-local
    /^224\./, // Multicast
    /^255\./, // Broadcast
  ];
  
  if (ipv4Patterns.some(p => p.test(ip))) return true;
  
  const ipv6Patterns = [
    /^::1$/, // Loopback
    /^::$/, // Unspecified
    /^fc00:/i, // Unique local
    /^fe80:/i, // Link-local
    /^ff00:/i, // Multicast
    /^169\.254\.169\.254/, // AWS metadata
  ];
  
  if (ipv6Patterns.some(p => p.test(ip))) return true;
  
  return false;
};

const validateURL = (urlString) => {
  try {
    const url = new URL(urlString);
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Only HTTP and HTTPS protocols are supported');
    }
    return url;
  } catch (err) {
    throw new Error(`Invalid URL: ${err.message}`);
  }
};

const resolveAndValidateHost = async (hostname) => {
  try {
    let ips = [];
    try {
      ips = await dnsResolve4(hostname);
    } catch (err) {
      ips = await dnsResolve6(hostname);
    }
    
    if (!ips || ips.length === 0) {
      throw new Error('Could not resolve hostname');
    }
    
    for (const ip of ips) {
      if (isPrivateIP(ip)) {
        throw new Error('Cannot access private or loopback addresses. NexProbe cannot call localhost APIs.');
      }
    }
    
    return ips[0];
  } catch (err) {
    throw new Error(`DNS resolution failed: ${err.message}`);
  }
};

const executeRequest = async (method, url, headers = {}, body = null, timeout = 30000) => {
  return new Promise(async (resolve, reject) => {
    try {
      const urlObj = validateURL(url);
      const ip = await resolveAndValidateHost(urlObj.hostname);
      
      const options = {
        method: method.toUpperCase(),
        hostname: ip,
        port: urlObj.port,
        path: urlObj.pathname + urlObj.search,
        headers: {
          'Host': urlObj.hostname,
          ...headers,
        },
        timeout,
      };
      
      const protocol = urlObj.protocol === 'https:' ? https : http;
      const startTime = Date.now();
      let responseData = '';
      let responseSize = 0;
      const maxSize = 5 * 1024 * 1024; // 5MB limit
      
      const req = protocol.request(options, (res) => {
        const responseTime = Date.now() - startTime;
        
        res.on('data', (chunk) => {
          responseSize += chunk.length;
          if (responseSize > maxSize) {
            req.destroy();
            reject(new Error('Response too large (max 5MB)'));
            return;
          }
          responseData += chunk.toString();
        });
        
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: responseData,
            time: responseTime,
            size: responseSize,
          });
        });
      });
      
      req.on('error', (err) => {
        reject(new Error(`Request failed: ${err.message}`));
      });
      
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout (30s limit)'));
      });
      
      if (body) {
        req.write(body);
      }
      
      req.end();
    } catch (err) {
      reject(err);
    }
  });
};

export { executeRequest, validateURL, resolveAndValidateHost };

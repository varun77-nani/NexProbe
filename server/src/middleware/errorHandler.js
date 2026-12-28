
import { HttpError } from '../utils/httpError.js';

export function notFound(_request, response) {
  return response.status(404).json({ success: false, message: 'Route not found.' });
}

function safeErrorMessage(error) {
  return String(error?.message || '')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[redacted database URL]')
    .replace(/Bearer\s+[^\s]+/gi, 'Bearer [redacted]')
    .replace(/(password|secret|token|authorization|api[-_]?key)\s*[=:]\s*[^\s,;]+/gi, '$1=[redacted]')
    .slice(0, 500);
}

export function errorHandler(error, request, response, _next) {
  const status = error instanceof HttpError || (error.status >= 400 && error.status < 500)
    ? error.status
    : 500;

  const message = status === 500 ? 'Internal server error.' : error.message;

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({
      success: false,
      message: 'Invalid JSON request body.'
    });
  }

  if (status === 500) {
    console.error('Request failed with an internal server error.', {
      method: request?.method,
      path: request?.originalUrl?.split('?')[0],
      name: error?.name,
      code: error?.code,
      message: safeErrorMessage(error),
      stack: error?.stack?.split('\n').slice(1, 4).map((line) => line.trim())
    });
  }

  return response.status(status).json({
    success: false,
    message,
    ...(error.errors && { errors: error.errors }),
    ...(error.code && status < 500 && { code: error.code }),
    ...(error.policy && { policy: error.policy })
  });
}

import { HttpError } from '../utils/httpError.js';

export function notFound(_request, response) {
  return response.status(404).json({ success: false, message: 'Route not found.' });
}

export function errorHandler(error, _request, response, _next) {
  const status = error instanceof HttpError || (error.status >= 400 && error.status < 500) ? error.status : 500;
  const message = status === 500 ? 'Internal server error.' : error.message;
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ success: false, message: 'Invalid JSON request body.' });
  }
  if (status === 500) console.error('Request failed with an internal server error.');
  return response.status(status).json({ success: false, message, ...(error.errors && { errors: error.errors }) });
}

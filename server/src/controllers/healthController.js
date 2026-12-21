import { getDatabaseStatus } from '../config/database.js';

export function healthController(getStatus = getDatabaseStatus) {
  return (_request, response) => {
    const database = getStatus();
    const connected = database === 'connected';

    return response.status(connected ? 200 : 503).json({
      success: connected,
      data: { status: connected ? 'ok' : 'degraded', database },
    });
  };
}

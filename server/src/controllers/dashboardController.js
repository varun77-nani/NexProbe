import { dashboardUserId } from '../services/dashboardService.js';

export function createDashboardController(dashboard) {
  return async (request, response) => {
    const data = await dashboard(dashboardUserId(request.user.id));
    return response.json({ success: true, data });
  };
}

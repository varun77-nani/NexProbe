import axios from 'axios';

export function createApiClient(baseURL = import.meta.env?.VITE_API_URL || '/api') {
  return axios.create({ baseURL, timeout: 10000 });
}

export const api = createApiClient();

export async function getHealth(options = {}, client = api) {
  const response = await client.get('/health', options);
  return response.data;
}

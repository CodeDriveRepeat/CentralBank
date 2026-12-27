import axios from 'axios';
export interface Identity { institutionId: string; institutionName: string; roles: string[]; permissions: string[]; keyId: string; }
const apiClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1', timeout: 30000, headers: { 'Content-Type': 'application/json' } });
apiClient.interceptors.request.use(config => {
  const token = sessionStorage.getItem('centralbank_admin_token');
  if (token) {
    if (sessionStorage.getItem('centralbank_credential_kind') === 'api-key') config.headers['X-API-Key'] = token;
    else config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
apiClient.interceptors.response.use(response => response, error => Promise.reject(new Error(error.response?.data?.error?.message || error.message || 'Gateway request failed')));
export async function readData<T>(path: string): Promise<T> {
  const response = await apiClient.get(path);
  if (response.data.success !== true) throw new Error('Gateway did not confirm this request');
  return response.data.data;
}
export async function writeData(path: string, body: Record<string, unknown> = {}) {
  const response = await apiClient.post(path, body);
  if (response.data.success !== true) throw new Error('Gateway did not confirm this operation');
  return response.data.data ?? { message: response.data.message || 'Operation accepted by gateway' };
}
export default apiClient;

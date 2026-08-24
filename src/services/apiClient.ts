// API Client — unified fetch wrapper with configurable baseURL
// Currently uses local static data; set NEXT_PUBLIC_API_URL to switch to live backend

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: unknown;
  headers?: Record<string, string>;
  token?: string;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, headers = {}, token } = options;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (token) {
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method,
    headers: requestHeaders,
  };

  if (body !== undefined) {
    config.body = JSON.stringify(body);
  }

  // If no API base URL configured, throw to let callers fall back to static data
  if (!API_BASE_URL) {
    throw new Error('API_URL_NOT_CONFIGURED');
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export const apiClient = {
  get: <T>(endpoint: string, token?: string) =>
    apiRequest<T>(endpoint, { method: 'GET', token }),
  post: <T>(endpoint: string, body?: unknown, token?: string) =>
    apiRequest<T>(endpoint, { method: 'POST', body, token }),
  put: <T>(endpoint: string, body?: unknown, token?: string) =>
    apiRequest<T>(endpoint, { method: 'PUT', body, token }),
  patch: <T>(endpoint: string, body?: unknown, token?: string) =>
    apiRequest<T>(endpoint, { method: 'PATCH', body, token }),
  delete: <T>(endpoint: string, token?: string) =>
    apiRequest<T>(endpoint, { method: 'DELETE', token }),
};

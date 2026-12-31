import axios from 'axios';
import { normalizeApiError } from './api-error';

const TOKEN_KEY = 'mordisquitos-token';

// Single source of truth for the API base URL — shared with raw fetch
// callers (e.g. PinScreen) so they honor VITE_API_URL too.
export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Adjunta el token en cada request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers['x-app-token'] = token;
  }
  return config;
});

// En 401 limpia el token y redirige a /login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.replace('/login');
    }
    // Surface the server's real error message ({ success, error }) to every
    // consumer pattern — e.message readers and data.message readers alike.
    normalizeApiError(error);
    return Promise.reject(error);
  },
);

export default api;

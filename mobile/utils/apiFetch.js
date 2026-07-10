// ─────────────────────────────────────────────────────────────────────────────
// utils/apiFetch.js — Authenticated fetch with automatic token refresh
//
// Usage:
//   import { apiFetch } from '../../utils/apiFetch';
//   const res = await apiFetch(`${API_BASE}/orders`);
//   const res = await apiFetch(`${API_BASE}/orders`, { method: 'POST', body: ... });
//
// Behaviour:
//   1. Reads the current access token from SecureStore.
//   2. Merges Authorization: Bearer <token> into the request headers.
//   3. On 401 → tries to refresh via POST /api/auth/refresh.
//      • Success → saves new token, retries the original request once.
//      • Failure → deletes both tokens from SecureStore, returns 401 response.
//   4. All other responses are returned as-is.
// ─────────────────────────────────────────────────────────────────────────────

import * as SecureStore from 'expo-secure-store';
import { API_BASE } from '../constants/api';

const ACCESS_TOKEN_KEY  = 'corior-auth-token';
const REFRESH_TOKEN_KEY = 'corior-refresh-token';

/**
 * Drop-in replacement for fetch() that handles Bearer auth and silent
 * token refresh on 401 responses.
 *
 * @param {string} url       - Full URL to request.
 * @param {RequestInit} [options={}] - Standard fetch options (method, headers, body, …).
 * @returns {Promise<Response>}
 */
export async function apiFetch(url, options = {}) {
  // ── 1. Read current access token ──────────────────────────────────────────
  const accessToken = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);

  // ── 2. Merge Authorization header ─────────────────────────────────────────
  const authHeaders = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};

  const requestOptions = {
    ...options,
    headers: {
      ...authHeaders,
      ...(options.headers ?? {}),
    },
  };

  // ── 3. First attempt ───────────────────────────────────────────────────────
  let response = await fetch(url, requestOptions);

  if (response.status !== 401) {
    return response;
  }

  // ── 4. 401 received — attempt silent token refresh ─────────────────────────
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

  if (!refreshToken) {
    // Nothing to refresh with; caller gets the 401 back.
    return response;
  }

  try {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ refreshToken }),
    });

    if (!refreshRes.ok) {
      throw new Error('Refresh failed');
    }

    const { token: newToken, refreshToken: newRefreshToken } = await refreshRes.json();

    // Persist new access token
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, newToken);

    // Persist rotated refresh token if the server returned one
    if (newRefreshToken) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, newRefreshToken);
    }

    // ── 5. Retry original request with new token ─────────────────────────────
    const retryOptions = {
      ...options,
      headers: {
        ...(options.headers ?? {}),
        Authorization: `Bearer ${newToken}`,
      },
    };

    return fetch(url, retryOptions);
  } catch (_err) {
    // Refresh failed — clear both tokens so the app can redirect to login
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY).catch(() => {});
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => {});

    // Return the original 401 so callers can handle it (e.g. redirect to login)
    return response;
  }
}

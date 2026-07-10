import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { useAuthStore } from './store/authStore';
import { API_BASE } from './config/api';

// ────────────────────────────────────────────────────────
// Global Fetch Interceptor for HttpOnly Cookie & Silent Refresh
// ────────────────────────────────────────────────────────
const originalFetch = window.fetch;
window.fetch = async function (resource, init = {}) {
  // Ensure credentials is set to 'include' so cookies are automatically sent and set
  init.credentials = 'include';

  let response = await originalFetch(resource, init);

  // Check if it's an authentication route to avoid refresh loops
  const isAuthRoute = typeof resource === 'string' && (
    resource.includes('/auth/login') ||
    resource.includes('/auth/register') ||
    resource.includes('/auth/refresh') ||
    resource.includes('/auth/logout')
  );

  // Silent Token Refresh: if access token expires (401), request a refresh and retry
  if (response.status === 401 && !isAuthRoute) {
    try {
      const storedRefreshToken = sessionStorage.getItem('qb-refresh-token');
      
      const refreshRes = await originalFetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken: storedRefreshToken }),
        credentials: 'include'
      });

      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const newToken = refreshData.token;
        const newRefreshToken = refreshData.refreshToken;

        if (newToken) {
          sessionStorage.setItem('qb-auth-token', newToken);
          useAuthStore.setState({ token: newToken });
          
          if (!init.headers) {
            init.headers = {};
          }
          init.headers['Authorization'] = `Bearer ${newToken}`;
        }
        if (newRefreshToken) {
          sessionStorage.setItem('qb-refresh-token', newRefreshToken);
        }

        // Retry the original request with the fresh access token
        response = await originalFetch(resource, init);
      } else {
        // Refresh token expired or revoked -> clear client-side session state
        sessionStorage.removeItem('qb-auth-token');
        sessionStorage.removeItem('qb-refresh-token');
        useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    } catch (refreshErr) {
      console.error('Silent token refresh failed:', refreshErr);
    }
  }

  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

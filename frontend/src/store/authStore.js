import { create } from 'zustand';

import { API_BASE } from '../config/api';

export const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: sessionStorage.getItem('qb-auth-token') !== null,
  // Compatibility bridge: keep the actual token state in store
  token: sessionStorage.getItem('qb-auth-token'),
  loading: false,
  error: null,

  initialize: async () => {
    const sessionToken = sessionStorage.getItem('qb-auth-token');
    if (!sessionToken) {
      set({ user: null, token: null, isAuthenticated: false, loading: false });
      return;
    }

    set({ loading: true });
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: {
          'Authorization': `Bearer ${sessionToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        set({ user: data, token: sessionToken, error: null, isAuthenticated: true });
      } else {
        // Token expired or invalid
        get().logout();
      }
    } catch (err) {
      console.error('Session initialization failed:', err);
      // Safety check: clear authentication state if the server is unreachable/error occurs
      set({ user: null, token: null, isAuthenticated: false });
    } finally {
      set({ loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Login failed');
      }

      if (data.token) {
        sessionStorage.setItem('qb-auth-token', data.token);
      }
      if (data.refreshToken) {
        sessionStorage.setItem('qb-refresh-token', data.refreshToken);
      }
      set({ user: data.user, token: data.token || 'cookie-auth-active', isAuthenticated: true, error: null });
      return { success: true };
    } catch (err) {
      set({ error: err.message });
      return { success: false, message: err.message };
    } finally {
      set({ loading: false });
    }
  },

  register: async (name, email, password, phone, role = 'customer', partnerDetails = {}) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, email, password, phone, role, ...partnerDetails })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      if (data.token) {
        sessionStorage.setItem('qb-auth-token', data.token);
      }
      if (data.refreshToken) {
        sessionStorage.setItem('qb-refresh-token', data.refreshToken);
      }
      set({ user: data.user, token: data.token || 'cookie-auth-active', isAuthenticated: true, error: null });
      return { success: true };
    } catch (err) {
      set({ error: err.message });
      return { success: false, message: err.message };
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    try {
      const token = get().token;
      const refreshToken = sessionStorage.getItem('qb-refresh-token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      await fetch(`${API_BASE}/auth/logout`, { 
        method: 'POST',
        headers,
        body: JSON.stringify({ refreshToken })
      });
    } catch (e) {
      console.error('Logout request failed:', e);
    }
    sessionStorage.removeItem('qb-auth-token');
    sessionStorage.removeItem('qb-refresh-token');
    set({ user: null, token: null, isAuthenticated: false, error: null });
  },

  submitKyc: async (documentType, documentNumber) => {
    const { isAuthenticated, token } = get();
    if (!isAuthenticated) return { success: false, message: 'Not authenticated' };

    set({ loading: true });
    try {
      const headers = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/auth/kyc`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ documentType, documentNumber })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'KYC submission failed');
      }

      set({ user: data, error: null });
      return { success: true };
    } catch (err) {
      set({ error: err.message });
      return { success: false, message: err.message };
    } finally {
      set({ loading: false });
    }
  },

  addAddress: async (address) => {
    const { user, isAuthenticated, token } = get();
    if (!user || !isAuthenticated) return { success: false, message: 'Not authenticated' };

    set({ loading: true });
    try {
      const currentAddresses = user.addresses || [];
      
      let updatedAddresses = [...currentAddresses];
      if (address.isDefault) {
        updatedAddresses = updatedAddresses.map(addr => ({ ...addr, isDefault: false }));
      }
      
      const newAddress = { 
        _id: Math.random().toString(36).substr(2, 9), 
        ...address 
      };
      
      updatedAddresses.push(newAddress);

      const headers = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ addresses: updatedAddresses })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to add address');
      }

      set({ user: data, error: null });
      return { success: true };
    } catch (err) {
      set({ error: err.message });
      return { success: false, message: err.message };
    } finally {
      set({ loading: false });
    }
  },

  deleteAddress: async (addressId) => {
    const { user, isAuthenticated, token } = get();
    if (!user || !isAuthenticated) return;

    try {
      const updatedAddresses = (user.addresses || []).filter(addr => String(addr._id) !== String(addressId));
      
      if (updatedAddresses.length > 0 && !updatedAddresses.some(addr => addr.isDefault)) {
        updatedAddresses[0].isDefault = true;
      }

      const headers = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ addresses: updatedAddresses })
      });

      if (res.ok) {
        const data = await res.json();
        set({ user: data });
      }
    } catch (err) {
      console.error('Delete address failed:', err);
    }
  }
}));

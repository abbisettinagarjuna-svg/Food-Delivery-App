import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { API_BASE } from '../constants/api';

const TOKEN_KEY = 'corior-auth-token';
const REFRESH_KEY = 'corior-refresh-token';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  loading: false,
  error: null,

  initialize: async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      set({ user: null, token: null, isAuthenticated: false, loading: false });
      return;
    }
    set({ loading: true });
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        set({ user: data, token, isAuthenticated: true, error: null });
      } else {
        await get().logout();
      }
    } catch (err) {
      console.error('Session init failed:', err);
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      if (data.token) {
        await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      }
      if (data.refreshToken) {
        await SecureStore.setItemAsync(REFRESH_KEY, data.refreshToken);
      }
      set({ user: data.user, token: data.token, isAuthenticated: true, error: null });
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, phone, role, ...partnerDetails }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      if (data.token) {
        await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      }
      if (data.refreshToken) {
        await SecureStore.setItemAsync(REFRESH_KEY, data.refreshToken);
      }
      set({ user: data.user, token: data.token, isAuthenticated: true, error: null });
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
      const { token } = get();
      const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
      if (token) {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ refreshToken }),
        });
      }
    } catch (e) {
      console.error('Logout request failed:', e);
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    set({ user: null, token: null, isAuthenticated: false, error: null });
  },

  deleteAccount: async (password) => {
    const { token } = get();
    if (!token) return { success: false, message: 'Not authenticated' };
    set({ loading: true });
    try {
      const res = await fetch(`${API_BASE}/auth/account`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Account deletion failed');
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_KEY);
      set({ user: null, token: null, isAuthenticated: false, error: null });
      return { success: true };
    } catch (err) {
      set({ error: err.message });
      return { success: false, message: err.message };
    } finally {
      set({ loading: false });
    }
  },

  addAddress: async (address) => {
    const { user, token } = get();
    if (!user || !token) return { success: false, message: 'Not authenticated' };
    set({ loading: true });
    try {
      let updatedAddresses = [...(user.addresses || [])];
      if (address.isDefault) {
        updatedAddresses = updatedAddresses.map(a => ({ ...a, isDefault: false }));
      }
      updatedAddresses.push({ _id: Math.random().toString(36).substr(2, 9), ...address });
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ addresses: updatedAddresses }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add address');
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
    const { user, token } = get();
    if (!user || !token) return;
    try {
      let updatedAddresses = (user.addresses || []).filter(
        a => String(a._id) !== String(addressId)
      );
      if (updatedAddresses.length > 0 && !updatedAddresses.some(a => a.isDefault)) {
        updatedAddresses[0].isDefault = true;
      }
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ addresses: updatedAddresses }),
      });
      if (res.ok) {
        const data = await res.json();
        set({ user: data });
      }
    } catch (err) {
      console.error('Delete address failed:', err);
    }
  },

  updateUser: (userData) => set({ user: { ...get().user, ...userData } }),
}));

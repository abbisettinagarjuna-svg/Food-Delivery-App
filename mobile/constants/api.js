// ─────────────────────────────────────────────────────────────────────────────
// API Configuration
//
// In development:  automatically resolves the host from Expo's hostUri so the
//                  app works on Android Emulator, iOS Simulator, and real
//                  devices on the same WiFi — no manual IP edits needed.
// In production:   points to the deployed backend domain.
// ─────────────────────────────────────────────────────────────────────────────

import Constants from 'expo-constants';

const getApiBase = () => {
  if (__DEV__) {
    // Constants.expoConfig.hostUri is set by Expo Go / dev-client to the
    // address of the Metro bundler, e.g. "192.168.1.42:8081".
    // Splitting on ':' gives just the IP/hostname — we then append :5000/api.
    const host = Constants.expoConfig?.hostUri?.split(':')[0] || '10.0.2.2';
    return `http://${host}:5000/api`;
  }
  return 'https://api.corior.com/api'; // update when you have a real domain
};

export const API_BASE = getApiBase();

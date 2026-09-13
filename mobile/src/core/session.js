// src/core/session.js
// Mobile session/context storage boundary for authenticated Worker sync.
// Tokens are kept in Expo SecureStore; project/device context is non-secret state.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'agri.auth.access_token';
const PROJECT_KEY = 'agri.active_project_id';
const DEVICE_KEY = 'agri.device_id';

function createDeviceId() {
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function setAuthToken(token) {
  if (!token) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

export function getAuthToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearAuthSession() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await AsyncStorage.removeItem(PROJECT_KEY);
}

export function getProjectId() {
  return AsyncStorage.getItem(PROJECT_KEY);
}

export function setProjectId(projectId) {
  if (!projectId) return AsyncStorage.removeItem(PROJECT_KEY);
  return AsyncStorage.setItem(PROJECT_KEY, projectId);
}

export async function getDeviceId() {
  let deviceId = await AsyncStorage.getItem(DEVICE_KEY);
  if (!deviceId) {
    deviceId = createDeviceId();
    await AsyncStorage.setItem(DEVICE_KEY, deviceId);
  }
  return deviceId;
}

export async function hasAuthenticatedSession() {
  const [token, projectId] = await Promise.all([getAuthToken(), getProjectId()]);
  return Boolean(token && projectId);
}

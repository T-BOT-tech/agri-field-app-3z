// src/core/session.js
// Tokens are secret state and stay in SecureStore. Project/device context is non-secret.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'agri.auth.access_token';
const REFRESH_TOKEN_KEY = 'agri.auth.refresh_token';
const PROJECT_KEY = 'agri.active_project_id';
const DEVICE_KEY = 'agri.device_id';
const USER_KEY = 'agri.auth.user_id';

function createDeviceId() {
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map(b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function setAuthToken(token) {
  if (!token) return SecureStore.deleteItemAsync(TOKEN_KEY);
  return SecureStore.setItemAsync(TOKEN_KEY, token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
}

export function getAuthToken() { return SecureStore.getItemAsync(TOKEN_KEY); }
export function getRefreshToken() { return SecureStore.getItemAsync(REFRESH_TOKEN_KEY); }
export function setRefreshToken(token) {
  return token
    ? SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK })
    : SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

export async function clearAuthSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    AsyncStorage.removeItem(PROJECT_KEY),
    AsyncStorage.removeItem(USER_KEY),
  ]);
}

export function getProjectId() { return AsyncStorage.getItem(PROJECT_KEY); }
export function getUserId() { return AsyncStorage.getItem(USER_KEY); }
export function setUserId(userId) {
  return userId ? AsyncStorage.setItem(USER_KEY, String(userId)) : AsyncStorage.removeItem(USER_KEY);
}
export function setProjectId(projectId) {
  return projectId ? AsyncStorage.setItem(PROJECT_KEY, String(projectId)) : AsyncStorage.removeItem(PROJECT_KEY);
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

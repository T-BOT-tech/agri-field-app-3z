import { describe, expect, it } from 'vitest';
import { getApiBaseUrl, getSyncEndpoint } from './api-config';

describe('canonical mobile API configuration', () => {
  it('normalizes the single configured Worker origin', () => {
    expect(getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'https://worker.example.test/' })).toBe('https://worker.example.test');
    expect(getSyncEndpoint({ EXPO_PUBLIC_API_URL: 'https://worker.example.test/' })).toBe('https://worker.example.test/api/sync/ingest');
  });

  it('allows local HTTP development endpoints only', () => {
    expect(getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'http://10.0.2.2:8787' })).toBe('http://10.0.2.2:8787');
    expect(() => getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'http://worker.example.test' })).toThrow('api_url_must_use_https');
  });

  it('blocks every Worker API origin in a demo-only build', () => {
    expect(() => getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'https://worker.example.test', EXPO_PUBLIC_DEMO_MODE: 'true' })).toThrow('demo_network_access_disabled');
    expect(() => getSyncEndpoint({ EXPO_PUBLIC_API_URL: 'https://worker.example.test', EXPO_PUBLIC_DEMO_MODE: 'true' })).toThrow('demo_network_access_disabled');
  });

  it('fails closed when the canonical variable is missing or malformed', () => {
    expect(() => getApiBaseUrl({ NEXT_PUBLIC_API_URL: 'https://legacy.example.test', SYNC_URL: 'https://legacy.example.test/api/sync/ingest' })).toThrow('api_url_missing');
    expect(() => getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'not-a-url' })).toThrow('api_url_invalid');
    expect(() => getApiBaseUrl({ EXPO_PUBLIC_API_URL: 'https://worker.example.test/api' })).toThrow('api_url_invalid');
  });
});

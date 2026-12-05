import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ token: 'test-token', projectId: 'project-1' }));
vi.mock('./session', () => ({
  getAuthToken: async () => session.token,
  getProjectId: async () => session.projectId,
}));

import { applyIncomingFarmerConflict, applyIncomingPlotConflict, applyIncomingSurveyConflict, fetchConflictDetails, fetchOpenConflicts, keepServerConflictVersion } from './conflict-client';

describe('mobile conflict client', () => {
  beforeEach(() => {
    session.token = 'test-token';
    session.projectId = 'project-1';
    global.fetch = vi.fn();
  });

  it('loads only open conflicts for the selected project with authentication', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ data: [{ conflict_id: 'c-1' }] }), { status: 200 }));
    await expect(fetchOpenConflicts({ EXPO_PUBLIC_API_URL: 'https://worker.example/' })).resolves.toEqual([{ conflict_id: 'c-1' }]);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://worker.example/api/v1/conflicts?project_id=project-1&status=OPEN',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token', 'X-Project-ID': 'project-1' }) }),
    );
  });

  it('loads conflict detail with the same project scope', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ conflict_id: 'c/2', current_payload_json: '{}', incoming_payload_json: '{}' }), { status: 200 }));
    await fetchConflictDetails('c/2', { EXPO_PUBLIC_API_URL: 'https://worker.example' });
    expect(global.fetch.mock.calls[0][0]).toBe('https://worker.example/api/v1/conflicts/c%2F2?project_id=project-1');
  });

  it('keeps the server version by rejecting the incoming event with project scope', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ conflict_id: 'c-3', resolution_status: 'REJECTED' }), { status: 200 }));
    await expect(keepServerConflictVersion('c-3', { EXPO_PUBLIC_API_URL: 'https://worker.example' })).resolves.toMatchObject({ resolution_status: 'REJECTED' });
    expect(global.fetch).toHaveBeenCalledWith('https://worker.example/api/v1/conflicts/c-3?project_id=project-1', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ resolution_status: 'REJECTED' }), headers: expect.objectContaining({ Authorization: 'Bearer test-token', 'X-Project-ID': 'project-1' }) }));
  });

  it('applies the stored incoming farmer snapshot with authenticated project scope', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ conflict_id: 'c-4', resolution_status: 'APPLIED', version: 4 }), { status: 200 }));
    await expect(applyIncomingFarmerConflict('c-4', { EXPO_PUBLIC_API_URL: 'https://worker.example' })).resolves.toMatchObject({ resolution_status: 'APPLIED', version: 4 });
    expect(global.fetch).toHaveBeenCalledWith('https://worker.example/api/v1/conflicts/c-4?project_id=project-1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ action: 'APPLY_INCOMING' }),
      headers: expect.objectContaining({ Authorization: 'Bearer test-token', 'X-Project-ID': 'project-1' }),
    }));
  });

  it('applies the stored incoming plot snapshot with authenticated project scope', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ conflict_id: 'c-plot', resolution_status: 'APPLIED', entity_type: 'PLOT', version: 5 }), { status: 200 }));
    await expect(applyIncomingPlotConflict('c-plot', { EXPO_PUBLIC_API_URL: 'https://worker.example' })).resolves.toMatchObject({ resolution_status: 'APPLIED', entity_type: 'PLOT', version: 5 });
    expect(global.fetch).toHaveBeenCalledWith('https://worker.example/api/v1/conflicts/c-plot?project_id=project-1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ action: 'APPLY_INCOMING' }),
      headers: expect.objectContaining({ Authorization: 'Bearer test-token', 'X-Project-ID': 'project-1' }),
    }));
  });

  it('applies the stored incoming survey snapshot with authenticated project scope', async () => {
    global.fetch.mockResolvedValue(new Response(JSON.stringify({ conflict_id: 'c-survey', resolution_status: 'APPLIED', entity_type: 'SURVEY', version: 3 }), { status: 200 }));
    await expect(applyIncomingSurveyConflict('c-survey', { EXPO_PUBLIC_API_URL: 'https://worker.example' })).resolves.toMatchObject({ resolution_status: 'APPLIED', entity_type: 'SURVEY', version: 3 });
    expect(global.fetch).toHaveBeenCalledWith('https://worker.example/api/v1/conflicts/c-survey?project_id=project-1', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ action: 'APPLY_INCOMING' }),
      headers: expect.objectContaining({ Authorization: 'Bearer test-token', 'X-Project-ID': 'project-1' }),
    }));
  });

  it('fails closed when authentication is absent', async () => {
    session.token = null;
    await expect(fetchOpenConflicts({ EXPO_PUBLIC_API_URL: 'https://worker.example' })).rejects.toThrow('authentication_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fails when no project is selected', async () => {
    session.projectId = null;
    await expect(fetchOpenConflicts({ EXPO_PUBLIC_API_URL: 'https://worker.example' })).rejects.toThrow('project_required');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

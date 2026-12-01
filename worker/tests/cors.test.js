import { describe, expect, it } from 'vitest';
import worker from '../index.js';

describe('Worker CORS preflight', () => {
  it('allows the version precondition header used by operational deletes', async () => {
    const request = new Request('https://worker.test/api/v1/plots/plot-1?project_id=project-1', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://app.example.test',
        'Access-Control-Request-Method': 'DELETE',
        'Access-Control-Request-Headers': 'authorization,content-type,if-match-version,x-content-sha256',
      },
    });

    const response = await worker.fetch(request, {});

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('If-Match-Version');
    expect(response.headers.get('Access-Control-Allow-Headers')).toContain('X-Content-SHA256');
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('DELETE');
  });
});

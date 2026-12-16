import { describe, expect, it } from 'vitest';
import { handleWorkOperationsApi } from '../work-operations-api.js';

function makeEnv({ projectRole = 'MANAGER', assigneeRole = 'FIELD_AGENT', assignment = null, submission = null, submissions = [], reviewDecisions = [], teamMembers = [] } = {}) {
  const calls = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({ sql, args });
            return {
              async first() {
                if (sql.includes('FROM projects')) return { id: 'project-1', organization_id: 'org-1', status: 'ACTIVE' };
                if (sql.includes('FROM project_members')) return { user_id: args[1], role: args[1] === 'manager-1' ? projectRole : assigneeRole, status: 'ACTIVE' };
                if (sql.includes('FROM work_assignments')) return assignment;
                if (sql.includes('FROM work_submissions')) return submission;
                return null;
              },
              async all() { return { results: sql.includes('FROM project_members pm') ? teamMembers : sql.includes('FROM work_review_decisions') ? reviewDecisions : sql.includes('FROM work_submissions') ? submissions : [] }; },
              async run() { return { meta: { changes: 1 } }; },
              sql, args,
            };
          },
        };
      },
      async batch(statements) {
        calls.push(...statements.map(statement => ({ sql: statement.sql, args: statement.args, batch: true })));
        return statements.map(() => ({ meta: { changes: 1 } }));
      },
    },
    calls,
  };
  return env;
}

const context = { userId: 'manager-1', organizationId: 'org-1', role: 'MANAGER', deviceId: 'device-1' };
function url(path) { return new URL(`https://worker.test${path}`); }
function request(method, path, body, headers = {}) {
  return new Request(url(path), {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('work operations API', () => {
  it('requires a project scope for every Work request', async () => {
    const env = makeEnv();
    const target = url('/api/v1/work/assignments');
    const response = await handleWorkOperationsApi(request('GET', target.pathname), env, context, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'project_id_required' });
  });

  it('returns project-scoped Work capabilities for a manager', async () => {
    const env = makeEnv({ projectRole: 'MANAGER' });
    const target = url('/api/v1/work/capabilities?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      role: 'MANAGER', canManageAssignments: true,
      canReviewSubmissions: true, canViewTeamAssignments: true,
    });
  });

  it('keeps reviewer review access while withholding assignment management', async () => {
    const env = makeEnv({ projectRole: 'REVIEWER' });
    const target = url('/api/v1/work/capabilities?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      role: 'REVIEWER', canManageAssignments: false,
      canReviewSubmissions: true, canViewTeamAssignments: true,
    });
  });

  it('does not grant Work capabilities to a viewer beyond read-only own access', async () => {
    const env = makeEnv({ projectRole: 'VIEWER' });
    const target = url('/api/v1/work/capabilities?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      role: 'VIEWER', canManageAssignments: false,
      canReviewSubmissions: false, canViewTeamAssignments: false,
    });
  });

  it('returns only active assignable project members and display-safe fields', async () => {
    const env = makeEnv({ teamMembers: [
      { user_id: 'agent-1', name: 'Aster Bekele', role: 'FIELD_AGENT' },
      { user_id: 'manager-2', name: 'Dawit Alemu', role: 'MANAGER' },
    ] });
    const target = url('/api/v1/work/team-members?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [
      { user_id: 'agent-1', name: 'Aster Bekele', role: 'FIELD_AGENT' },
      { user_id: 'manager-2', name: 'Dawit Alemu', role: 'MANAGER' },
    ] });
    const query = env.calls.find(call => call.sql?.includes('FROM project_members pm'));
    expect(query.args).toEqual(['org-1', 'project-1']);
    expect(query.sql).toContain("pm.status = 'ACTIVE'");
    expect(query.sql).toContain("u.status = 'ACTIVE'");
    expect(query.sql).not.toMatch(/u\.email|u\.phone/i);
  });

  it('does not expose the assignee directory to a field agent', async () => {
    const env = makeEnv();
    const agentContext = { userId: 'agent-1', organizationId: 'org-1', role: 'FIELD_AGENT', deviceId: 'device-2' };
    const target = url('/api/v1/work/team-members?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, agentContext, target);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'forbidden' });
    expect(env.calls.some(call => call.sql?.includes('FROM project_members pm'))).toBe(false);
  });

  it('allows a project REVIEWER to list team assignments', async () => {
    const env = makeEnv({ projectRole: 'REVIEWER' });
    const target = url('/api/v1/work/assignments?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: [], limit: 50 });
  });

  it('does not expose the team assignment list to a project VIEWER', async () => {
    const env = makeEnv({ projectRole: 'VIEWER' });
    const target = url('/api/v1/work/assignments?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'forbidden' });
    expect(env.calls.some(call => call.sql?.includes('FROM work_assignments'))).toBe(false);
  });

  it('rejects tenant-controlled fields in assignment creation', async () => {
    const env = makeEnv();
    const target = url('/api/v1/work/assignments?project_id=project-1');
    const response = await handleWorkOperationsApi(request('POST', target.pathname + target.search, {
      assigned_to: 'agent-1', title: 'Visit supplier farm', organization_id: 'other-org',
    }, { 'Idempotency-Key': 'assign-1' }), env, context, target);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'field_not_allowed', field: 'organization_id' });
    expect(env.calls.filter(call => call.batch)).toHaveLength(0);
  });

  it('creates an assignment with server-owned tenant, actor and lifecycle fields', async () => {
    const env = makeEnv({ projectRole: 'MANAGER', assigneeRole: 'FIELD_AGENT' });
    const target = url('/api/v1/work/assignments?project_id=project-1');
    const response = await handleWorkOperationsApi(request('POST', target.pathname + target.search, {
      assigned_to: 'agent-1', title: 'Verify supplier farm', priority: 'HIGH',
      instructions: 'Confirm farm and plot records.',
    }, { 'Idempotency-Key': 'assignment-key-1' }), env, context, target);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({
      organization_id: 'org-1', project_id: 'project-1', assigned_to: 'agent-1',
      created_by: 'manager-1', status: 'ASSIGNED', priority: 'HIGH',
      idempotency_key: 'assignment-key-1', version: 1,
    });
    const insert = env.calls.find(call => call.sql?.startsWith('INSERT INTO work_assignments'));
    expect(insert.args).toContain('org-1');
    expect(insert.args).toContain('project-1');
    expect(insert.args).toContain('manager-1');
  });

  it('returns review decision history with assignment submissions', async () => {
    const env = makeEnv({
      projectRole: 'REVIEWER',
      assignment: { assignment_id: 'assignment-1', assigned_to: 'agent-1', status: 'ACCEPTED' },
      submissions: [{ submission_id: 'submission-1', assignment_id: 'assignment-1', status: 'ACCEPTED' }],
      reviewDecisions: [{ decision_id: 'decision-1', submission_id: 'submission-1', reviewer_id: 'reviewer-1', decision: 'ACCEPT', reason: null, decided_at: '2026-12-11T10:00:00.000Z' }],
    });
    const target = url('/api/v1/work/assignments/assignment-1/submissions?project_id=project-1');
    const response = await handleWorkOperationsApi(request('GET', target.pathname + target.search), env, context, target);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [{ submission_id: 'submission-1', assignment_id: 'assignment-1', status: 'ACCEPTED', review_decisions: [{ decision_id: 'decision-1', submission_id: 'submission-1', reviewer_id: 'reviewer-1', decision: 'ACCEPT', reason: null, decided_at: '2026-12-11T10:00:00.000Z' }] }] });
    expect(env.calls.some(call => call.sql?.includes('FROM work_review_decisions'))).toBe(true);
  });

  it('requires a reason when a reviewer returns a submission', async () => {
    const env = makeEnv({ projectRole: 'REVIEWER', submission: { submission_id: 'sub-1', submitted_by: 'agent-1', status: 'SUBMITTED', assignment_id: 'assignment-1' } });
    const target = url('/api/v1/work/submissions/sub-1/review?project_id=project-1');
    const response = await handleWorkOperationsApi(request('POST', target.pathname + target.search, {
      decision: 'RETURN', reason: '   ',
    }, { 'Idempotency-Key': 'review-key-1' }), env, context, target);
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: 'review_decision_invalid' });
    expect(env.calls.filter(call => call.batch)).toHaveLength(0);
  });

  it('prevents a reviewer from reviewing their own submission', async () => {
    const env = makeEnv({ projectRole: 'REVIEWER', submission: { submission_id: 'sub-1', submitted_by: 'manager-1', status: 'SUBMITTED', assignment_id: 'assignment-1' } });
    const target = url('/api/v1/work/submissions/sub-1/review?project_id=project-1');
    const response = await handleWorkOperationsApi(request('POST', target.pathname + target.search, {
      decision: 'ACCEPT',
    }, { 'Idempotency-Key': 'review-key-2' }), env, context, target);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'self_review_not_allowed' });
    expect(env.calls.filter(call => call.batch)).toHaveLength(0);
  });
});

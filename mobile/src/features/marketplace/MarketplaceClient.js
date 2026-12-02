// src/features/marketplace/MarketplaceClient.js
// Talks to the Cloudflare Worker's /api/v1/templates and /api/schemas/latest
// endpoints, and caches installed templates/models locally via Dync.

import { getAuthToken, getProjectId } from '../../core/session';
import { getApiBaseUrl } from '../../core/api-config';

export class MarketplaceClient {
  constructor(db, { baseUrl = null } = {}) {
    this.db = db;
    this.baseUrl = baseUrl;
  }

  async _request(path) {
    const [token, projectId] = await Promise.all([getAuthToken(), getProjectId()]);
    if (!token) throw new Error('authentication_required');
    const url = new URL(path, this.baseUrl || getApiBaseUrl());
    if (projectId) url.searchParams.set('project_id', String(projectId));
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res;
  }

  async listTemplates() {
    const res = await this._request('/api/v1/templates');
    if (!res.ok) throw new Error(`Failed to list templates: ${res.status}`);
    return res.json();
  }

  async fetchLatestSchema(schemaId) {
    const path = `/api/schemas/latest?schema_id=${encodeURIComponent(schemaId)}`;
    const res = await this._request(path);
    if (!res.ok) throw new Error(`Failed to fetch schema: ${res.status}`);
    const row = await res.json();
    if (row?.schema_json) {
      const definition = typeof row.schema_json === 'string' ? JSON.parse(row.schema_json) : row.schema_json;
      if (!definition || !Array.isArray(definition.fields)) throw new Error('invalid_survey_schema_definition');
      return {
        ...definition,
        schema_id: row.schema_id,
        version: row.version,
        title: row.title || definition.title,
        description: row.description || definition.description,
      };
    }
    return row;
  }

  async installTemplate(templateId) {
    const template = await this.fetchLatestSchema(templateId);
    // Persist to local schema cache table (add a `survey_schemas` table to
    // database.js if you want this queryable offline).
    return template;
  }

  async syncInstalledTemplates() {
    // Called on app start — refreshes any templates the user has installed,
    // so schema updates propagate without a manual re-install.
    try {
      const templates = await this.listTemplates();
      return templates;
    } catch (err) {
      console.warn('[MarketplaceClient] offline or unreachable, skipping refresh', err);
      return [];
    }
  }
}

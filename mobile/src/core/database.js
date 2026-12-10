// src/core/database.js
// Native SQLite persistence for the mobile app. The public query interface is
// intentionally small and matches the existing feature/workflow consumers.

import * as SQLite from 'expo-sqlite';
import { getSyncEndpoint } from './api-config';

function hashScopePart(value) {
  let hash = 14695981039346656037n;
  for (const character of String(value)) {
    hash ^= BigInt(character.codePointAt(0));
    hash = BigInt.asUintN(64, hash * 1099511628211n);
  }
  return hash.toString(16).padStart(16, '0');
}
const SCHEMA_VERSION = 5;


const TABLES = Object.freeze({
  farmers: {
    id: 'farmer_id',
    columns: ['farmer_id', 'national_id', 'first_name', 'last_name', 'phone_number', 'gender', 'date_of_birth', 'village_name', 'cooperative_id', 'qr_code_hash', 'biometric_voice_hash', 'credit_score', 'version', 'sync_status', 'created_at', 'updated_at', 'deleted_at'],
    sql: `CREATE TABLE IF NOT EXISTS farmers (
      farmer_id TEXT PRIMARY KEY, national_id TEXT UNIQUE, first_name TEXT NOT NULL,
      last_name TEXT, phone_number TEXT, gender TEXT CHECK (gender IN ('M','F','O')),
      date_of_birth TEXT, village_name TEXT, cooperative_id TEXT,
      qr_code_hash TEXT UNIQUE, biometric_voice_hash TEXT, credit_score REAL NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
      sync_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING','SYNCED','FAILED')),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
    )`,
  },
  plots: {
    id: 'plot_id',
    columns: ['plot_id', 'farmer_id', 'plot_code', 'plot_name', 'area_hectares', 'elevation_meters', 'slope_percentage', 'geometry_type', 'geojson_data', 'eudr_deforestation_risk', 'primary_crop', 'planting_year', 'version', 'sync_status', 'created_at', 'updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS plots (
      plot_id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL REFERENCES farmers(farmer_id) ON DELETE CASCADE,
      plot_code TEXT UNIQUE, plot_name TEXT DEFAULT 'Main Plot', area_hectares REAL NOT NULL,
      elevation_meters REAL, slope_percentage REAL, geometry_type TEXT NOT NULL CHECK (geometry_type IN ('Point','Polygon')),
      geojson_data TEXT NOT NULL, eudr_deforestation_risk TEXT NOT NULL DEFAULT 'UNKNOWN'
        CHECK (eudr_deforestation_risk IN ('PASS','WARNING','FAIL','UNKNOWN')),
      primary_crop TEXT, planting_year INTEGER, version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
      sync_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING','SYNCED','FAILED')),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  surveys: {
    id: 'survey_id',
    columns: ['survey_id', 'plot_id', 'farmer_id', 'agent_id', 'schema_id', 'schema_version', 'estimated_yield_kg', 'actual_harvest_kg', 'pest_infestation_level', 'survey_duration_seconds', 'form_data_json', 'confidence_rating', 'photo_manifest_json', 'merkle_proof_hash', 'gps_latitude', 'gps_longitude', 'gps_accuracy_meters', 'version', 'sync_status', 'created_at', 'updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS surveys (
      survey_id TEXT PRIMARY KEY, plot_id TEXT REFERENCES plots(plot_id) ON DELETE SET NULL,
      farmer_id TEXT NOT NULL REFERENCES farmers(farmer_id) ON DELETE CASCADE, agent_id TEXT NOT NULL,
      schema_id TEXT NOT NULL, schema_version INTEGER NOT NULL, estimated_yield_kg REAL,
      actual_harvest_kg REAL, pest_infestation_level TEXT, survey_duration_seconds INTEGER NOT NULL,
      form_data_json TEXT NOT NULL, confidence_rating TEXT NOT NULL DEFAULT 'HIGH' CHECK (confidence_rating IN ('HIGH','LOW_ESTIMATE')),
      photo_manifest_json TEXT, merkle_proof_hash TEXT NOT NULL, gps_latitude REAL, gps_longitude REAL,
      gps_accuracy_meters REAL, version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
      sync_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING','SYNCED','FAILED')),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  sync_queue: {
    id: 'queue_id',
    columns: ['queue_id', 'entity_type', 'entity_id', 'action', 'priority', 'payload_json', 'idempotency_key', 'status', 'retry_count', 'last_error', 'created_at', 'updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS sync_queue (
      queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('FARMER','PLOT','SURVEY','MEDIA','SCHEMA','FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD')),
      entity_id TEXT NOT NULL, action TEXT NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
      priority INTEGER NOT NULL DEFAULT 2 CHECK (priority IN (1,2,3)), payload_json TEXT NOT NULL,
      idempotency_key TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','PROCESSING','RECEIVED','CONFLICT','REJECTED','FAILED','SYNCED')),
      retry_count INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  evidence_queue: {
    id: 'evidence_id',
    columns: ['evidence_id', 'entity_type', 'entity_id', 'evidence_type', 'local_uri', 'content_hash', 'content_length', 'content_type', 'captured_at', 'latitude', 'longitude', 'accuracy_meters', 'metadata_json', 'file_name', 'status', 'retry_count', 'last_error', 'created_at', 'updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS evidence_queue (
      evidence_id TEXT PRIMARY KEY, entity_type TEXT NOT NULL CHECK (entity_type IN ('FARMER','PLOT','SURVEY')),
      entity_id TEXT NOT NULL, evidence_type TEXT NOT NULL CHECK (evidence_type IN ('PHOTO','VIDEO','DOCUMENT','GPS','SIGNATURE','OTHER')),
      local_uri TEXT NOT NULL, content_hash TEXT NOT NULL, content_length INTEGER NOT NULL CHECK (content_length > 0),
      content_type TEXT NOT NULL, captured_at TEXT NOT NULL, latitude REAL, longitude REAL, accuracy_meters REAL,
      metadata_json TEXT NOT NULL, file_name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','UPLOADING','UPLOADED','FAILED')),
      retry_count INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  farms: {
    id: 'farm_id',
    columns: ['farm_id','farm_name','local_reference','locality','administrative_area','country_code','approximate_area_ha','area_source','latitude','longitude','notes','record_state','version','created_at','updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS farms (
      farm_id TEXT PRIMARY KEY, farm_name TEXT, local_reference TEXT, locality TEXT,
      administrative_area TEXT, country_code TEXT, approximate_area_ha REAL CHECK (approximate_area_ha IS NULL OR approximate_area_ha > 0), area_source TEXT,
      latitude REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
      longitude REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180), notes TEXT, record_state TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
      version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  farmer_farms: {
    id: 'relationship_id',
    columns: ['relationship_id','farmer_id','farm_id','relationship_type','valid_from','valid_to','source','notes','record_state','version','created_at','updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS farmer_farms (
      relationship_id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL REFERENCES farmers(farmer_id),
      farm_id TEXT NOT NULL REFERENCES farms(farm_id),
      relationship_type TEXT NOT NULL CHECK (relationship_type IN ('OPERATOR_MANAGER','TENANT_LESSEE','OWNER_REPORTED','HOUSEHOLD','OTHER')),
      valid_from TEXT, valid_to TEXT, source TEXT, notes TEXT, record_state TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
      version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  farm_plots: {
    id: 'farm_plot_id',
    columns: ['farm_plot_id','farm_id','plot_id','valid_from','valid_to','source','notes','record_state','version','created_at','updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS farm_plots (
      farm_plot_id TEXT PRIMARY KEY, farm_id TEXT NOT NULL REFERENCES farms(farm_id),
      plot_id TEXT NOT NULL REFERENCES plots(plot_id), valid_from TEXT, valid_to TEXT, source TEXT, notes TEXT,
      record_state TEXT NOT NULL DEFAULT 'LOCAL_ONLY', version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  crop_cycles: {
    id: 'cycle_id',
    columns: ['cycle_id','farm_id','plot_id','crop_name','variety','season_label','planting_date','expected_harvest_date','actual_harvest_date','status','source','notes','record_state','version','created_at','updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS crop_cycles (
      cycle_id TEXT PRIMARY KEY, farm_id TEXT NOT NULL REFERENCES farms(farm_id),
      plot_id TEXT REFERENCES plots(plot_id), crop_name TEXT NOT NULL, variety TEXT, season_label TEXT,
      planting_date TEXT, expected_harvest_date TEXT, actual_harvest_date TEXT,
      status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','PLANTED','GROWING','HARVESTED','CLOSED')),
      source TEXT, notes TEXT, record_state TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
      version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  production_records: {
    id: 'production_id',
    columns: ['production_id','cycle_id','farm_id','plot_id','record_type','product_name','quantity','unit','period_start','period_end','quality_grade','source','evidence_reference','notes','recorded_at','record_state','version','created_at','updated_at'],
    sql: `CREATE TABLE IF NOT EXISTS production_records (
      production_id TEXT PRIMARY KEY, cycle_id TEXT REFERENCES crop_cycles(cycle_id),
      farm_id TEXT NOT NULL REFERENCES farms(farm_id), plot_id TEXT REFERENCES plots(plot_id),
      record_type TEXT NOT NULL CHECK (record_type IN ('ESTIMATE','ACTUAL')),
      product_name TEXT NOT NULL, quantity REAL NOT NULL CHECK (quantity >= 0), unit TEXT NOT NULL,
      period_start TEXT, period_end TEXT, quality_grade TEXT, source TEXT, evidence_reference TEXT, notes TEXT,
      recorded_at TEXT NOT NULL, record_state TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
      version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`,
  },
  audit_log: {
    id: 'log_id',
    columns: ['log_id', 'entity_type', 'entity_id', 'action', 'actor_id', 'detail_json', 'created_at'],
    sql: `CREATE TABLE IF NOT EXISTS audit_log (
      log_id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
      action TEXT NOT NULL, actor_id TEXT, detail_json TEXT, created_at TEXT NOT NULL
    )`,
  },
});

const ENTITY_TYPES = Object.freeze({ farmers: 'FARMER', plots: 'PLOT', surveys: 'SURVEY', farms: 'FARM', farmer_farms: 'FARMER_FARM', farm_plots: 'FARM_PLOT', crop_cycles: 'CROP_CYCLE', production_records: 'PRODUCTION_RECORD' });
const LOCAL_AUDIT_TYPES = Object.freeze({
  farms: 'FARM', farmer_farms: 'FARMER_FARM', farm_plots: 'FARM_PLOT',
  crop_cycles: 'CROP_CYCLE', production_records: 'PRODUCTION_RECORD',
});
const quote = (identifier) => `"${identifier}"`;

class SQLiteQuery {
  constructor(database, tableName) {
    if (!TABLES[tableName]) throw new Error(`unknown_database_table:${tableName}`);
    this.database = database;
    this.tableName = tableName;
    this.definition = TABLES[tableName];
  }

  async find(where = {}) {
    const { clause, values } = this._where(where);
    const sql = `SELECT * FROM ${quote(this.tableName)}${clause} ORDER BY rowid`;
    return this.database._run(async (db) => db.getAllAsync(sql, ...values));
  }

  async findOne(where = {}) {
    const { clause, values } = this._where(where);
    const sql = `SELECT * FROM ${quote(this.tableName)}${clause} LIMIT 1`;
    return this.database._run(async (db) => db.getFirstAsync(sql, ...values));
  }

  async insert(record) {
    this._assertColumns(record);
    const now = new Date().toISOString();
    const row = { ...record };
    if (this.definition.columns.includes('created_at') && row.created_at == null) row.created_at = now;
    if (this.definition.columns.includes('updated_at') && row.updated_at == null) row.updated_at = now;
    if (this.definition.columns.includes('version') && row.version == null) row.version = 1;
    const keys = Object.keys(row);
    if (!keys.length) throw new Error('database_insert_empty');
    const sql = `INSERT INTO ${quote(this.tableName)} (${keys.map(quote).join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
    return this.database._run(async (db) => {
      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.runAsync(sql, ...keys.map((key) => row[key]));
        if (ENTITY_TYPES[this.tableName]) {
          // Farm-domain tables track record_state; core farmer/plot/survey
          // tables retain their existing sync_status schema and must not be
          // updated with a column they do not define.
          if (LOCAL_AUDIT_TYPES[this.tableName]) {
            row.record_state = 'PENDING_SYNC';
            await txn.runAsync(`UPDATE ${quote(this.tableName)} SET record_state = ? WHERE ${quote(this.definition.id)} = ?`, 'PENDING_SYNC', row[this.definition.id]);
          }
          await this._enqueue(txn, row, 'CREATE');
        }
        if (LOCAL_AUDIT_TYPES[this.tableName]) {
          await txn.runAsync(
            'INSERT INTO audit_log (entity_type, entity_id, action, detail_json, created_at) VALUES (?, ?, ?, ?, ?)',
            LOCAL_AUDIT_TYPES[this.tableName], row[this.definition.id], 'CREATE_LOCAL', JSON.stringify({ record_state: 'PENDING_SYNC' }), now,
          );
        }
      });
      return row;
    });
  }

  async update(where, changes) {
    this._assertColumns(changes);
    const keys = Object.keys(changes || {});
    if (!keys.length) return 0;
    const condition = this._where(where);
    if (!condition.clause) throw new Error('database_update_requires_filter');
    return this.database._run(async (db) => {
      let affected = 0;
      await db.withExclusiveTransactionAsync(async (txn) => {
        const current = await txn.getFirstAsync(
          `SELECT * FROM ${quote(this.tableName)}${condition.clause} LIMIT 1`, ...condition.values,
        );
        if (!current) return;
        const assignments = keys.map((key) => `${quote(key)} = ?`).join(', ');
        const result = await txn.runAsync(
          `UPDATE ${quote(this.tableName)} SET ${assignments}${condition.clause}`,
          ...keys.map((key) => changes[key]), ...condition.values,
        );
        affected = result.changes;
        const businessChanges = keys.filter((key) => !['sync_status','record_state','version'].includes(key));
        if (affected && businessChanges.length && ENTITY_TYPES[this.tableName]) {
          const updated = { ...current, ...changes };
          if (LOCAL_AUDIT_TYPES[this.tableName]) {
            updated.version = Number(current.version || 1) + 1;
            updated.record_state = 'PENDING_SYNC';
            await txn.runAsync(`UPDATE ${quote(this.tableName)} SET version = ?, record_state = ? WHERE ${quote(this.definition.id)} = ?`, updated.version, updated.record_state, current[this.definition.id]);
          }
          await this._enqueue(txn, updated, 'UPDATE');
        }
        if (affected && businessChanges.length && LOCAL_AUDIT_TYPES[this.tableName]) {
          await txn.runAsync(
            'INSERT INTO audit_log (entity_type, entity_id, action, detail_json, created_at) VALUES (?, ?, ?, ?, ?)',
            LOCAL_AUDIT_TYPES[this.tableName], current[this.definition.id], 'UPDATE_LOCAL',
            JSON.stringify({ changed_fields: businessChanges, record_state: 'PENDING_SYNC' }), new Date().toISOString(),
          );
        }
      });
      return affected;
    });
  }

  async _enqueue(txn, row, action) {
    const now = new Date().toISOString();
    const entityType = ENTITY_TYPES[this.tableName];
    const id = row[this.definition.id];
    const payload = Object.fromEntries(this.definition.columns.filter((column) => column !== 'record_state' && row[column] !== undefined).map((column) => [column, row[column]]));
    payload.version = row.version || 1;
    const idempotencyKey = `mobile-${entityType.toLowerCase()}-${id}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await txn.runAsync(
      `INSERT INTO sync_queue (entity_type, entity_id, action, priority, payload_json, idempotency_key, status, retry_count, created_at, updated_at)
       VALUES (?, ?, ?, 2, ?, ?, 'PENDING', 0, ?, ?)`,
      entityType, id, action, JSON.stringify(payload), idempotencyKey, now, now,
    );
  }

  _where(where = {}) {
    const entries = Object.entries(where || {});
    for (const [key] of entries) {
      if (!this.definition.columns.includes(key)) throw new Error(`unknown_database_column:${this.tableName}.${key}`);
    }
    if (!entries.length) return { clause: '', values: [] };
    return {
      clause: ` WHERE ${entries.map(([key, value]) => value === null ? `${quote(key)} IS NULL` : `${quote(key)} = ?`).join(' AND ')}`,
      values: entries.filter(([, value]) => value !== null).map(([, value]) => value),
    };
  }

  _assertColumns(record = {}) {
    for (const key of Object.keys(record || {})) {
      if (!this.definition.columns.includes(key)) throw new Error(`unknown_database_column:${this.tableName}.${key}`);
    }
  }
}

class MobileDatabase {
  constructor() {
    this._databasePromise = null;
    this._databaseName = null;
  }

  async setScope(userId, projectId) {
    if (userId == null || String(userId).trim() === '' || projectId == null || String(projectId).trim() === '') throw new Error('database_scope_required');
    const nextName = `agri-field-${hashScopePart(userId)}-${hashScopePart(projectId)}.db`;
    if (this._databasePromise && this._databaseName !== nextName) await this.close();
    this._databaseName = nextName;
    return nextName;
  }

  async clearScope() {
    await this.close();
    this._databaseName = null;
  }

  get syncEndpoint() {
    return getSyncEndpoint();
  }

  query(tableName) {
    return new SQLiteQuery(this, tableName);
  }

  async confirmSyncOperation({ queueId, entityType, entityId, version }) {
    if (!Number.isSafeInteger(queueId) || queueId < 1 || !entityType || entityId == null) {
      throw new Error('sync_confirmation_scope_required');
    }
    const tableName = Object.keys(ENTITY_TYPES).find((name) => ENTITY_TYPES[name] === entityType);
    if (!tableName || !TABLES[tableName]) throw new Error('sync_confirmation_entity_unsupported');
    const idColumn = TABLES[tableName].id;
    const now = new Date().toISOString();
    const confirmedVersion = Number.isSafeInteger(version) && version >= 1 ? version : null;

    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      // Bind the queue transition to the complete operation identity. A stale or
      // mismatched caller must never confirm a different entity's queue row.
      const queueResult = await txn.runAsync(
        'UPDATE "sync_queue" SET status = ?, last_error = NULL, updated_at = ? WHERE queue_id = ? AND entity_type = ? AND entity_id = ?',
        'SYNCED', now, queueId, entityType, String(entityId),
      );
      if (queueResult.changes !== 1) throw new Error('sync_confirmation_queue_item_scope_mismatch');

      const laterOperation = await txn.getFirstAsync(
        'SELECT queue_id FROM "sync_queue" WHERE entity_type = ? AND entity_id = ? AND queue_id > ? AND status != ? ORDER BY queue_id LIMIT 1',
        entityType, String(entityId), queueId, 'SYNCED',
      );
      if (!laterOperation) {
        const changes = entityType === 'FARMER' || entityType === 'PLOT' || entityType === 'SURVEY'
          ? { sync_status: 'SYNCED' }
          : { record_state: 'SYNCED' };
        if (confirmedVersion != null) changes.version = confirmedVersion;
        const keys = Object.keys(changes);
        const entityResult = await txn.runAsync(
          `UPDATE ${quote(tableName)} SET ${keys.map((key) => `${quote(key)} = ?`).join(', ')} WHERE ${quote(idColumn)} = ?`,
          ...keys.map((key) => changes[key]), String(entityId),
        );
        if (entityResult.changes !== 1) throw new Error('sync_confirmation_local_entity_missing');
      }
      return { queueConfirmed: true, entityReconciled: !laterOperation };
    }));
  }

  async restoreKeptServerConflict({ queueId, conflictId, entityType, entityId, snapshot }) {
    if (!Number.isSafeInteger(queueId) || queueId < 1 || !conflictId || !entityType || entityId == null) throw new Error('server_conflict_restore_scope_required');
    const tableName = Object.keys(ENTITY_TYPES).find((name) => ENTITY_TYPES[name] === entityType);
    if (!tableName || !TABLES[tableName]) throw new Error('server_conflict_restore_entity_unsupported');
    let serverRecord = snapshot;
    if (typeof serverRecord === 'string') {
      try { serverRecord = JSON.parse(serverRecord); } catch { throw new Error('server_conflict_snapshot_invalid'); }
    }
    if (!serverRecord || typeof serverRecord !== 'object' || Array.isArray(serverRecord)) throw new Error('server_conflict_snapshot_invalid');
    const idColumn = TABLES[tableName].id;
    if (String(serverRecord[idColumn] ?? '') !== String(entityId) || !Number.isSafeInteger(Number(serverRecord.version)) || Number(serverRecord.version) < 1) {
      throw new Error('server_conflict_snapshot_scope_invalid');
    }
    const excluded = new Set([idColumn, 'record_state', 'sync_status', 'national_id', 'biometric_voice_hash', 'credit_score']);
    const values = TABLES[tableName].columns
      .filter((column) => !excluded.has(column) && Object.prototype.hasOwnProperty.call(serverRecord, column))
      .map((column) => [column, serverRecord[column]]);
    values.push([['FARMER','PLOT','SURVEY'].includes(entityType) ? 'sync_status' : 'record_state', 'SYNCED']);
    if (!values.some(([column]) => column === 'version')) values.push(['version', Number(serverRecord.version)]);
    const now = new Date().toISOString();
    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      const laterOperation = await txn.getFirstAsync(
        'SELECT queue_id FROM "sync_queue" WHERE entity_type = ? AND entity_id = ? AND queue_id > ? AND status != ? ORDER BY queue_id LIMIT 1',
        entityType, String(entityId), queueId, 'SYNCED',
      );
      const marker = laterOperation ? 'server_version_kept_later_local_edits_preserved' : 'server_version_restored';
      const queueResult = await txn.runAsync(
        'UPDATE "sync_queue" SET status = ?, last_error = ?, updated_at = ? WHERE queue_id = ? AND entity_type = ? AND entity_id = ? AND status = ? AND last_error = ?',
        'REJECTED', marker, now, queueId, entityType, String(entityId), 'CONFLICT', `conflict:${conflictId}`,
      );
      if (queueResult.changes !== 1) throw new Error('server_conflict_restore_queue_scope_mismatch');
      if (laterOperation) return { queueResolved: true, entityRestored: false, laterOperationsPreserved: true };
      const assignments = values.map(([column]) => `${quote(column)} = ?`).join(', ');
      const result = await txn.runAsync(
        `UPDATE ${quote(tableName)} SET ${assignments} WHERE ${quote(idColumn)} = ?`,
        ...values.map(([, value]) => value), String(entityId),
      );
      if (result.changes !== 1) throw new Error('server_conflict_restore_local_entity_missing');
      if (!['farmers','plots','surveys'].includes(tableName)) {
        await txn.runAsync(
          'INSERT INTO audit_log (entity_type, entity_id, action, detail_json, created_at) VALUES (?, ?, ?, ?, ?)',
          entityType, String(entityId), 'SERVER_VERSION_RESTORED',
          JSON.stringify({ conflict_id: conflictId, version: Number(serverRecord.version) }), now,
        );
      }
      return { queueResolved: true, entityRestored: true, laterOperationsPreserved: false, version: Number(serverRecord.version) };
    }));
  }

  async createFarmWithRelationship(farm, relationship) {
    if (!farm?.farm_id || !relationship?.relationship_id || !relationship?.farmer_id ||
        String(relationship.farm_id) !== String(farm.farm_id)) throw new Error('farm_relationship_scope_required');
    const farmQuery = new SQLiteQuery(this, 'farms');
    const relationshipQuery = new SQLiteQuery(this, 'farmer_farms');
    farmQuery._assertColumns(farm);
    relationshipQuery._assertColumns(relationship);
    const now = new Date().toISOString();
    const farmRow = { ...farm, record_state: 'PENDING_SYNC', version: 1, created_at: now, updated_at: now };
    const relationshipRow = { ...relationship, record_state: 'PENDING_SYNC', version: 1, created_at: now, updated_at: now };
    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      for (const [table, row] of [['farms', farmRow], ['farmer_farms', relationshipRow]]) {
        const keys = Object.keys(row);
        await txn.runAsync(`INSERT INTO "${table}" (${keys.map(quote).join(',')}) VALUES (${keys.map(() => '?').join(',')})`, ...keys.map((key) => row[key]));
      }
      await farmQuery._enqueue(txn, farmRow, 'CREATE');
      await relationshipQuery._enqueue(txn, relationshipRow, 'CREATE');
      for (const [entityType, entityId, detail] of [
        ['FARM', farmRow.farm_id, { relationship_id: relationshipRow.relationship_id }],
        ['FARMER_FARM', relationshipRow.relationship_id, { farmer_id: relationshipRow.farmer_id, farm_id: relationshipRow.farm_id, relationship_type: relationshipRow.relationship_type }],
      ]) {
        await txn.runAsync(
          'INSERT INTO audit_log (entity_type, entity_id, action, detail_json, created_at) VALUES (?, ?, ?, ?, ?)',
          entityType, entityId, 'CREATE_LOCAL', JSON.stringify({ ...detail, record_state: 'PENDING_SYNC' }), now,
        );
      }
      return { farm: farmRow, relationship: relationshipRow, recordState: 'PENDING_SYNC' };
    }));
  }

  async saveMappingDraft(draftId, farmerId, plotId, payload) {
    if (!draftId || !farmerId || !payload || typeof payload !== 'object') {
      throw new Error('mapping_draft_invalid');
    }
    const now = new Date().toISOString();
    const serialized = JSON.stringify(payload);
    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      await txn.runAsync(
        `INSERT INTO mapping_drafts (draft_id, farmer_id, plot_id, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(draft_id) DO UPDATE SET
           farmer_id = excluded.farmer_id,
           plot_id = excluded.plot_id,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`,
        String(draftId), String(farmerId), plotId == null ? null : String(plotId), serialized, now, now,
      );
      return { draftId: String(draftId), updatedAt: now };
    }));
  }

  async savePlotAndDeleteMappingDraft(plot, mappingDraftId, farmerId, expectExisting = false) {
    if (!plot || typeof plot !== 'object' || !plot.plot_id || !farmerId || !plot.farmer_id || String(plot.farmer_id) !== String(farmerId)) {
      throw new Error('mapping_plot_scope_required');
    }
    if (mappingDraftId != null && !String(mappingDraftId).trim()) throw new Error('mapping_draft_scope_required');

    const plotQuery = new SQLiteQuery(this, 'plots');
    plotQuery._assertColumns(plot);
    const plotId = String(plot.plot_id);
    const ownerId = String(farmerId);
    const now = new Date().toISOString();

    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      const current = await txn.getFirstAsync(
        'SELECT * FROM "plots" WHERE "plot_id" = ? AND "farmer_id" = ? LIMIT 1',
        plotId,
        ownerId,
      );
      if (!current) {
        const conflicting = await txn.getFirstAsync(
          'SELECT farmer_id FROM "plots" WHERE "plot_id" = ? LIMIT 1',
          plotId,
        );
        if (conflicting) throw new Error('mapping_plot_scope_mismatch');
        if (expectExisting) throw new Error('mapping_plot_not_found');

        const row = {
          ...plot,
          plot_id: plotId,
          farmer_id: ownerId,
          version: plot.version || 1,
          created_at: plot.created_at || now,
          updated_at: plot.updated_at || now,
        };
        const keys = Object.keys(row);
        const sql = `INSERT INTO "plots" (${keys.map(quote).join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
        await txn.runAsync(sql, ...keys.map((key) => row[key]));
        await plotQuery._enqueue(txn, row, 'CREATE');
      } else {
        const row = {
          ...current,
          ...plot,
          plot_id: plotId,
          farmer_id: ownerId,
          version: (current.version || 1) + 1,
          created_at: current.created_at,
          updated_at: plot.updated_at || now,
        };
        const keys = Object.keys(row).filter((key) => key !== 'plot_id');
        const sql = `UPDATE "plots" SET ${keys.map((key) => `${quote(key)} = ?`).join(', ')} WHERE "plot_id" = ? AND "farmer_id" = ?`;
        const result = await txn.runAsync(sql, ...keys.map((key) => row[key]), plotId, ownerId);
        if (result.changes !== 1) throw new Error('mapping_plot_save_conflict');
        await plotQuery._enqueue(txn, row, 'UPDATE');
      }

      if (mappingDraftId) {
        await txn.runAsync(
          'DELETE FROM mapping_drafts WHERE draft_id = ? AND farmer_id = ?',
          String(mappingDraftId),
          ownerId,
        );
      }
      return { plotId, farmerId: ownerId, action: current ? 'UPDATE' : 'CREATE' };
    }));
  }

  async loadMappingDraft(draftId, farmerId) {
    if (!draftId || !farmerId) throw new Error('mapping_draft_scope_required');
    return this._run(async (database) => {
      const row = await database.getFirstAsync(
        'SELECT draft_id, farmer_id, plot_id, payload_json, created_at, updated_at FROM mapping_drafts WHERE draft_id = ? AND farmer_id = ? LIMIT 1',
        String(draftId), String(farmerId),
      );
      if (!row) return null;
      let payload;
      try {
        payload = JSON.parse(row.payload_json);
      } catch {
        throw new Error('mapping_draft_corrupt');
      }
      return { ...row, payload };
    });
  }

  async deleteMappingDraft(draftId, farmerId) {
    if (!draftId || !farmerId) throw new Error('mapping_draft_scope_required');
    return this._run(async (database) => database.withExclusiveTransactionAsync(async (txn) => {
      const result = await txn.runAsync('DELETE FROM mapping_drafts WHERE draft_id = ? AND farmer_id = ?', String(draftId), String(farmerId));
      return result.changes;
    }));
  }

  async initialize() {
    await this._run(async () => true);
  }

  async close() {
    const pending = this._databasePromise;
    this._databasePromise = null;
    if (pending) {
      const database = await pending;
      await database.closeAsync();
    }
  }

  async _run(operation) {
    const database = await this._open();
    return operation(database);
  }

  async _open() {
    if (!this._databaseName) throw new Error('database_scope_required');
    if (!this._databasePromise) {
      this._databasePromise = (async () => {
        const database = await SQLite.openDatabaseAsync(this._databaseName);
        await database.execAsync('PRAGMA foreign_keys = ON;');
        for (const definition of Object.values(TABLES)) await database.execAsync(definition.sql);
        // Upgrade legacy farmer rows without discarding records. A blank QR hash
        // becomes NULL so optional QR registration does not collide on UNIQUE.
        const farmerColumns = await database.getAllAsync('PRAGMA table_info("farmers")');
        const legacyRequired = ['last_name', 'village_name', 'qr_code_hash'].some((name) =>
          farmerColumns.some((column) => column.name === name && Number(column.notnull) === 1)
        );
        if (legacyRequired) {
          await database.execAsync('PRAGMA foreign_keys = OFF;');
          try {
            await database.withExclusiveTransactionAsync(async (txn) => {
              await txn.execAsync(`CREATE TABLE farmers_v2 (
                farmer_id TEXT PRIMARY KEY, national_id TEXT UNIQUE, first_name TEXT NOT NULL,
                last_name TEXT, phone_number TEXT, gender TEXT CHECK (gender IN ('M','F','O')),
                date_of_birth TEXT, village_name TEXT, cooperative_id TEXT,
                qr_code_hash TEXT UNIQUE, biometric_voice_hash TEXT, credit_score REAL NOT NULL DEFAULT 0,
                version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
                sync_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING','SYNCED','FAILED')),
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
              )`);
              await txn.execAsync(`INSERT INTO farmers_v2 (
                farmer_id,national_id,first_name,last_name,phone_number,gender,date_of_birth,
                village_name,cooperative_id,qr_code_hash,biometric_voice_hash,credit_score,
                version,sync_status,created_at,updated_at,deleted_at
              ) SELECT farmer_id,national_id,first_name,NULLIF(last_name,''),phone_number,gender,date_of_birth,
                NULLIF(village_name,''),cooperative_id,NULLIF(qr_code_hash,''),biometric_voice_hash,credit_score,
                version,sync_status,created_at,updated_at,deleted_at FROM farmers`);
              await txn.execAsync('DROP TABLE farmers;');
              await txn.execAsync('ALTER TABLE farmers_v2 RENAME TO farmers;');
            });
          } finally {
            await database.execAsync('PRAGMA foreign_keys = ON;');
          }
        }
        await database.execAsync(`CREATE TABLE IF NOT EXISTS mapping_drafts (draft_id TEXT PRIMARY KEY, farmer_id TEXT NOT NULL, plot_id TEXT, payload_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
        // Upgrade databases created by earlier app versions without discarding
        // local records. The version is server-owned after the first sync.
        for (const tableName of ['farmers', 'plots', 'surveys']) {
          const columns = await database.getAllAsync(`PRAGMA table_info(\"${tableName}\")`);
          if (!columns.some((column) => column.name === 'version')) {
            await database.execAsync(`ALTER TABLE \"${tableName}\" ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)`);
          }
        }
        const schemaVersionRow = await database.getFirstAsync('PRAGMA user_version');
        if (Number(schemaVersionRow?.user_version || 0) < 4) {
          await database.withExclusiveTransactionAsync(async (txn) => {
            await txn.execAsync(`CREATE TABLE sync_queue_v4 (queue_id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL CHECK (entity_type IN ('FARMER','PLOT','SURVEY','MEDIA','SCHEMA','FARM','FARMER_FARM','FARM_PLOT','CROP_CYCLE','PRODUCTION_RECORD')), entity_id TEXT NOT NULL, action TEXT NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')), priority INTEGER NOT NULL DEFAULT 2 CHECK (priority IN (1,2,3)), payload_json TEXT NOT NULL, idempotency_key TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PROCESSING','RECEIVED','CONFLICT','REJECTED','FAILED','SYNCED')), retry_count INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
            await txn.execAsync('INSERT INTO sync_queue_v4 (queue_id,entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,last_error,created_at,updated_at) SELECT queue_id,entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,last_error,created_at,updated_at FROM sync_queue');
            await txn.execAsync('DROP TABLE sync_queue');
            await txn.execAsync('ALTER TABLE sync_queue_v4 RENAME TO sync_queue');
            await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at) SELECT 'FARM',farm_id,'CREATE',2,json_object('farm_id',farm_id,'farm_name',farm_name,'local_reference',local_reference,'locality',locality,'administrative_area',administrative_area,'country_code',country_code,'approximate_area_ha',approximate_area_ha,'area_source',area_source,'latitude',latitude,'longitude',longitude,'notes',notes,'version',version,'created_at',created_at,'updated_at',updated_at),'migration-farm-' || farm_id,'PENDING',0,created_at,updated_at FROM farms WHERE record_state = 'LOCAL_ONLY'`);
            await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at) SELECT 'FARMER_FARM',relationship_id,'CREATE',2,json_object('relationship_id',relationship_id,'farmer_id',farmer_id,'farm_id',farm_id,'relationship_type',relationship_type,'valid_from',valid_from,'valid_to',valid_to,'source',source,'notes',notes,'version',version,'created_at',created_at,'updated_at',updated_at),'migration-farmer-farm-' || relationship_id,'PENDING',0,created_at,updated_at FROM farmer_farms WHERE record_state = 'LOCAL_ONLY'`);
            await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at) SELECT 'FARM_PLOT',farm_plot_id,'CREATE',2,json_object('farm_plot_id',farm_plot_id,'farm_id',farm_id,'plot_id',plot_id,'valid_from',valid_from,'valid_to',valid_to,'source',source,'notes',notes,'version',version,'created_at',created_at,'updated_at',updated_at),'migration-farm-plot-' || farm_plot_id,'PENDING',0,created_at,updated_at FROM farm_plots WHERE record_state = 'LOCAL_ONLY'`);
            await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at) SELECT 'CROP_CYCLE',cycle_id,'CREATE',2,json_object('cycle_id',cycle_id,'farm_id',farm_id,'plot_id',plot_id,'crop_name',crop_name,'variety',variety,'season_label',season_label,'planting_date',planting_date,'expected_harvest_date',expected_harvest_date,'actual_harvest_date',actual_harvest_date,'status',status,'source',source,'notes',notes,'version',version,'created_at',created_at,'updated_at',updated_at),'migration-crop-cycle-' || cycle_id,'PENDING',0,created_at,updated_at FROM crop_cycles WHERE record_state = 'LOCAL_ONLY'`);
            await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at) SELECT 'PRODUCTION_RECORD',production_id,'CREATE',2,json_object('production_id',production_id,'cycle_id',cycle_id,'farm_id',farm_id,'plot_id',plot_id,'record_type',record_type,'product_name',product_name,'quantity',quantity,'unit',unit,'period_start',period_start,'period_end',period_end,'quality_grade',quality_grade,'source',source,'evidence_reference',evidence_reference,'notes',notes,'recorded_at',recorded_at,'version',version,'created_at',created_at,'updated_at',updated_at),'migration-production-' || production_id,'PENDING',0,created_at,updated_at FROM production_records WHERE record_state = 'LOCAL_ONLY'`);
            for (const table of ['farms','farmer_farms','farm_plots','crop_cycles','production_records']) await txn.execAsync(`UPDATE ${table} SET record_state = 'PENDING_SYNC' WHERE record_state = 'LOCAL_ONLY'`);
          });
        }

        // Reconcile farm-domain records after interrupted writes/upgrades. Queue
        // entries are the durable source of sync intent; this repair is idempotent.
        if (Number(schemaVersionRow?.user_version || 0) < 5) {
          await database.withExclusiveTransactionAsync(async (txn) => {
            const repairs = [
              { table: 'farms', type: 'FARM', id: 'farm_id', fields: ['farm_id','farm_name','local_reference','locality','administrative_area','country_code','approximate_area_ha','area_source','latitude','longitude','notes','version','created_at','updated_at'], key: 'migration-v5-farm-' },
              { table: 'farmer_farms', type: 'FARMER_FARM', id: 'relationship_id', fields: ['relationship_id','farmer_id','farm_id','relationship_type','valid_from','valid_to','source','notes','version','created_at','updated_at'], key: 'migration-v5-farmer-farm-' },
              { table: 'farm_plots', type: 'FARM_PLOT', id: 'farm_plot_id', fields: ['farm_plot_id','farm_id','plot_id','valid_from','valid_to','source','notes','version','created_at','updated_at'], key: 'migration-v5-farm-plot-' },
              { table: 'crop_cycles', type: 'CROP_CYCLE', id: 'cycle_id', fields: ['cycle_id','farm_id','plot_id','crop_name','variety','season_label','planting_date','expected_harvest_date','actual_harvest_date','status','source','notes','version','created_at','updated_at'], key: 'migration-v5-crop-cycle-' },
              { table: 'production_records', type: 'PRODUCTION_RECORD', id: 'production_id', fields: ['production_id','cycle_id','farm_id','plot_id','record_type','product_name','quantity','unit','period_start','period_end','quality_grade','source','evidence_reference','notes','recorded_at','version','created_at','updated_at'], key: 'migration-v5-production-' },
            ];
            for (const item of repairs) {
              const json = item.fields.map((field) => `'${field}', "${field}"`).join(',');
              await txn.execAsync(`INSERT INTO sync_queue (entity_type,entity_id,action,priority,payload_json,idempotency_key,status,retry_count,created_at,updated_at)
                SELECT '${item.type}', "${item.id}", 'CREATE', 2, json_object(${json}), '${item.key}' || "${item.id}", 'PENDING', 0, created_at, updated_at
                FROM "${item.table}" local_record
                WHERE local_record.record_state IN ('LOCAL_ONLY','PENDING_SYNC')
                  AND NOT EXISTS (SELECT 1 FROM sync_queue queued WHERE queued.entity_type = '${item.type}' AND queued.entity_id = local_record."${item.id}")`);
              await txn.execAsync(`UPDATE "${item.table}" SET record_state = CASE (
                SELECT status FROM sync_queue queued WHERE queued.entity_type = '${item.type}'
                  AND queued.entity_id = "${item.table}"."${item.id}" ORDER BY queue_id DESC LIMIT 1
              ) WHEN 'SYNCED' THEN 'SYNCED' WHEN 'CONFLICT' THEN 'CONFLICT'
                WHEN 'REJECTED' THEN 'REJECTED' WHEN 'FAILED' THEN 'FAILED'
                ELSE 'PENDING_SYNC' END
                WHERE EXISTS (SELECT 1 FROM sync_queue queued WHERE queued.entity_type = '${item.type}'
                  AND queued.entity_id = "${item.table}"."${item.id}")`);
            }
          });
        }
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_farmer_farms_farmer ON farmer_farms(farmer_id);');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_farmer_farms_farm ON farmer_farms(farm_id);');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_farm_plots_farm ON farm_plots(farm_id);');
        await database.execAsync('CREATE UNIQUE INDEX IF NOT EXISTS idx_farm_plots_active_plot ON farm_plots(plot_id) WHERE valid_to IS NULL;');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_crop_cycles_farm ON crop_cycles(farm_id);');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_production_records_farm ON production_records(farm_id);');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_sync_queue_status_priority ON sync_queue(status, priority, created_at);')
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_evidence_queue_status_created ON evidence_queue(status, created_at);');
        await database.execAsync('CREATE INDEX IF NOT EXISTS idx_surveys_farmer ON surveys(farmer_id);');
        await database.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
        return database;
      })().catch((error) => {
        this._databasePromise = null;
        throw error;
      });
    }
    return this._databasePromise;
  }
}

export const db = new MobileDatabase();
export const farmerTable = TABLES.farmers;
export const plotTable = TABLES.plots;
export const surveyTable = TABLES.surveys;
export const syncQueueTable = TABLES.sync_queue;
export const evidenceQueueTable = TABLES.evidence_queue;
export const auditLogTable = TABLES.audit_log;

import type { Farmer, Plot, Survey } from "./mock-data";

export interface Project { id: string; name: string; project_type?: string | null; status: string; configuration_json?: string | null; created_at?: string; updated_at?: string; }
export interface Evidence { evidence_id: string; entity_type: string; entity_id: string; evidence_type: string; status: "PENDING" | "VERIFIED" | "REJECTED"; captured_at: string | null; created_at: string; updated_at: string; }
export interface Conflict { conflict_id: string; entity_type: string; entity_id: string; resolution_status: "OPEN" | "ACCEPTED" | "REJECTED" | "MERGED"; current_version: number | null; incoming_version: number | null; created_at: string; }
export interface AuditEntry { log_id: number; entity_type: string; entity_id: string; action: string; actor_id: string | null; project_id: string | null; device_id: string | null; detail_json: string; created_at: string; }
export interface DashboardStats { totalFarmers: number; totalPlots: number; totalSurveys: number; pendingSync: number; eudrCompliant: number; eudrWarning: number; eudrFail: number; totalAreaHa: number; totalEstimatedYield: number; }

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
function base() { if (!API_BASE) throw new Error("NEXT_PUBLIC_API_URL is not configured"); return API_BASE; }
function headers(projectId?: string) { return projectId ? { "X-Project-ID": projectId } : {}; }
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${base()}${path}`, { ...init, headers: { Accept: "application/json", ...headers(), ...init.headers }, cache: "no-store" });
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) throw new Error(typeof body === "string" ? body : body?.error || body?.detail || `HTTP ${response.status}`);
  return body as T;
}
function projectRequest<T>(path: string, projectId: string, init: RequestInit = {}) { return request<T>(path, { ...init, headers: { ...headers(projectId), ...init.headers } }); }

export async function fetchProjects(): Promise<Project[]> { return (await request<{ projects: Project[] }>("/api/v1/projects")).projects || []; }
export async function fetchFarmers(projectId: string): Promise<Farmer[]> { return (await projectRequest<{ data: Farmer[] }>(`/api/v1/farmers?project_id=${encodeURIComponent(projectId)}`, projectId)).data || []; }
export async function fetchPlots(projectId: string): Promise<Plot[]> { return (await projectRequest<{ data: Plot[] }>(`/api/v1/plots?project_id=${encodeURIComponent(projectId)}`, projectId)).data || []; }
export async function fetchSurveys(projectId: string): Promise<Survey[]> { return (await projectRequest<{ data: Survey[] }>(`/api/v1/surveys?project_id=${encodeURIComponent(projectId)}`, projectId)).data || []; }
export async function fetchEvidence(projectId: string): Promise<Evidence[]> { return (await projectRequest<{ data: Evidence[] }>(`/api/v1/evidence?project_id=${encodeURIComponent(projectId)}`, projectId)).data || []; }
export async function fetchConflicts(projectId: string, status = "OPEN"): Promise<Conflict[]> { return (await projectRequest<{ data: Conflict[] }>(`/api/v1/conflicts?project_id=${encodeURIComponent(projectId)}&status=${encodeURIComponent(status)}`, projectId)).data || []; }
export async function fetchAudit(projectId: string, limit = 50): Promise<AuditEntry[]> { return (await projectRequest<{ data: AuditEntry[] }>(`/api/v1/audit?project_id=${encodeURIComponent(projectId)}&limit=${limit}`, projectId)).data || []; }
export async function resolveConflict(projectId: string, conflictId: string, resolution_status: "ACCEPTED" | "REJECTED" | "MERGED") { return projectRequest(`/api/v1/conflicts/${encodeURIComponent(conflictId)}?project_id=${encodeURIComponent(projectId)}`, projectId, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resolution_status }) }); }
export async function updateEvidenceStatus(projectId: string, evidenceId: string, status: Evidence["status"]) { return projectRequest(`/api/v1/evidence/${encodeURIComponent(evidenceId)}?project_id=${encodeURIComponent(projectId)}`, projectId, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); }

export async function fetchDashboardStats(projectId: string): Promise<DashboardStats> {
  const [farmers, plots, surveys] = await Promise.all([fetchFarmers(projectId), fetchPlots(projectId), fetchSurveys(projectId)]);
  return { totalFarmers: farmers.length, totalPlots: plots.length, totalSurveys: surveys.length, pendingSync: [...farmers, ...plots, ...surveys].filter((x) => x.sync_status !== "SYNCED").length, eudrCompliant: plots.filter((p) => p.eudr_deforestation_risk === "PASS").length, eudrWarning: plots.filter((p) => p.eudr_deforestation_risk === "WARNING").length, eudrFail: plots.filter((p) => p.eudr_deforestation_risk === "FAIL" || p.eudr_deforestation_risk === "UNKNOWN").length, totalAreaHa: Math.round(plots.reduce((sum, p) => sum + Number(p.area_hectares || 0), 0) * 100) / 100, totalEstimatedYield: surveys.reduce((sum, s) => sum + Number(s.estimated_yield_kg || 0), 0) };
}

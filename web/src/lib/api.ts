// API client for the Cloudflare Worker backend. Currently returns mock data;
// swap the function bodies for `fetch` calls to the deployed worker once the
// REST endpoints are finalized. The return types stay the same.

import {
  farmers,
  plots,
  surveys,
  getDashboardStats,
  type Farmer,
  type Plot,
  type Survey,
} from "./mock-data";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

export async function fetchDashboardStats() {
  return getDashboardStats();
}

export async function fetchFarmers(): Promise<Farmer[]> {
  if (!API_BASE) return farmers;
  const res = await fetch(`${API_BASE}/api/farmers`);
  if (!res.ok) throw new Error(`Failed to fetch farmers: ${res.status}`);
  return res.json();
}

export async function fetchPlots(): Promise<Plot[]> {
  if (!API_BASE) return plots;
  const res = await fetch(`${API_BASE}/api/plots`);
  if (!res.ok) throw new Error(`Failed to fetch plots: ${res.status}`);
  return res.json();
}

export async function fetchSurveys(): Promise<Survey[]> {
  if (!API_BASE) return surveys;
  const res = await fetch(`${API_BASE}/api/surveys`);
  if (!res.ok) throw new Error(`Failed to fetch surveys: ${res.status}`);
  return res.json();
}

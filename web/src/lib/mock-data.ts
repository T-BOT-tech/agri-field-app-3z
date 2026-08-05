// Mock data for the dashboard. Replace these with calls to the Cloudflare Worker
// REST API once the endpoints are defined. The shapes mirror the D1 schema in
// worker/schema.sql so the swap is a 1:1 field mapping.

export type SyncStatus = "SYNCED" | "PENDING" | "FAILED";
export type EudrRisk = "PASS" | "WARNING" | "FAIL" | "UNKNOWN";

export interface Farmer {
  farmer_id: string;
  first_name: string;
  last_name: string;
  village_name: string;
  phone_number: string | null;
  gender: "M" | "F" | "O" | null;
  cooperative_id: string | null;
  credit_score: number;
  sync_status: SyncStatus;
  created_at: string;
  updated_at: string;
}

export interface Plot {
  plot_id: string;
  farmer_id: string;
  plot_name: string;
  area_hectares: number;
  geometry_type: "Point" | "Polygon";
  geojson_data: string;
  eudr_deforestation_risk: EudrRisk;
  primary_crop: string | null;
  planting_year: number | null;
  sync_status: SyncStatus;
  created_at: string;
  updated_at: string;
}

export interface Survey {
  survey_id: string;
  farmer_id: string;
  plot_id: string | null;
  schema_id: string;
  schema_version: number;
  estimated_yield_kg: number | null;
  pest_infestation_level: string | null;
  survey_duration_seconds: number;
  confidence_rating: "HIGH" | "LOW_ESTIMATE";
  sync_status: SyncStatus;
  created_at: string;
}

// ── Helpers ──────────────────────────────────────────────────────────

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function polygonAround(lat: number, lng: number, sizeDeg = 0.004): string {
  const coords = [
    [lng - sizeDeg, lat - sizeDeg],
    [lng + sizeDeg, lat - sizeDeg],
    [lng + sizeDeg, lat + sizeDeg],
    [lng - sizeDeg, lat + sizeDeg],
    [lng - sizeDeg, lat - sizeDeg],
  ];
  return JSON.stringify({ type: "Polygon", coordinates: [coords] });
}

// ── Farmers ──────────────────────────────────────────────────────────

export const farmers: Farmer[] = [
  {
    farmer_id: "farmer_001",
    first_name: "Amara",
    last_name: "Okafor",
    village_name: "Mwanga",
    phone_number: "+254 700 123 456",
    gender: "F",
    cooperative_id: "coop_01",
    credit_score: 720,
    sync_status: "SYNCED",
    created_at: daysAgo(120),
    updated_at: daysAgo(3),
  },
  {
    farmer_id: "farmer_002",
    first_name: "Jabari",
    last_name: "Mensah",
    village_name: "Kilimani",
    phone_number: "+254 711 234 567",
    gender: "M",
    cooperative_id: "coop_01",
    credit_score: 680,
    sync_status: "SYNCED",
    created_at: daysAgo(95),
    updated_at: daysAgo(5),
  },
  {
    farmer_id: "farmer_003",
    first_name: "Zola",
    last_name: "Adeyemi",
    village_name: "Taveta",
    phone_number: "+254 722 345 678",
    gender: "F",
    cooperative_id: "coop_02",
    credit_score: 590,
    sync_status: "PENDING",
    created_at: daysAgo(60),
    updated_at: daysAgo(1),
  },
  {
    farmer_id: "farmer_004",
    first_name: "Kofi",
    last_name: "Nwosu",
    village_name: "Mwanga",
    phone_number: null,
    gender: "M",
    cooperative_id: null,
    credit_score: 540,
    sync_status: "FAILED",
    created_at: daysAgo(40),
    updated_at: daysAgo(2),
  },
  {
    farmer_id: "farmer_005",
    first_name: "Fatima",
    last_name: "Bello",
    village_name: "Voi",
    phone_number: "+254 733 456 789",
    gender: "F",
    cooperative_id: "coop_02",
    credit_score: 710,
    sync_status: "SYNCED",
    created_at: daysAgo(30),
    updated_at: daysAgo(4),
  },
  {
    farmer_id: "farmer_006",
    first_name: "Sekani",
    last_name: "Olu",
    village_name: "Kilimani",
    phone_number: "+254 744 567 890",
    gender: "M",
    cooperative_id: "coop_01",
    credit_score: 630,
    sync_status: "PENDING",
    created_at: daysAgo(15),
    updated_at: daysAgo(0),
  },
  {
    farmer_id: "farmer_007",
    first_name: "Nia",
    last_name: "Eze",
    village_name: "Taveta",
    phone_number: "+254 755 678 901",
    gender: "F",
    cooperative_id: "coop_03",
    credit_score: 690,
    sync_status: "SYNCED",
    created_at: daysAgo(10),
    updated_at: daysAgo(6),
  },
  {
    farmer_id: "farmer_008",
    first_name: "Tariq",
    last_name: "Sow",
    village_name: "Voi",
    phone_number: null,
    gender: "M",
    cooperative_id: "coop_03",
    credit_score: 510,
    sync_status: "PENDING",
    created_at: daysAgo(5),
    updated_at: daysAgo(0),
  },
];

// ── Plots ───────────────────────────────────────────────────────────

export const plots: Plot[] = [
  {
    plot_id: "plot_001",
    farmer_id: "farmer_001",
    plot_name: "North Field",
    area_hectares: 5.2,
    geometry_type: "Polygon",
    geojson_data: polygonAround(-3.28, 37.85),
    eudr_deforestation_risk: "PASS",
    primary_crop: "Coffee",
    planting_year: 2021,
    sync_status: "SYNCED",
    created_at: daysAgo(118),
    updated_at: daysAgo(3),
  },
  {
    plot_id: "plot_002",
    farmer_id: "farmer_002",
    plot_name: "River Plot",
    area_hectares: 3.1,
    geometry_type: "Polygon",
    geojson_data: polygonAround(-3.35, 37.78),
    eudr_deforestation_risk: "WARNING",
    primary_crop: "Maize",
    planting_year: 2022,
    sync_status: "SYNCED",
    created_at: daysAgo(90),
    updated_at: daysAgo(5),
  },
  {
    plot_id: "plot_003",
    farmer_id: "farmer_003",
    plot_name: "Hillside",
    area_hectares: 7.8,
    geometry_type: "Polygon",
    geojson_data: polygonAround(-3.42, 37.92),
    eudr_deforestation_risk: "FAIL",
    primary_crop: "Avocado",
    planting_year: 2020,
    sync_status: "PENDING",
    created_at: daysAgo(58),
    updated_at: daysAgo(1),
  },
  {
    plot_id: "plot_004",
    farmer_id: "farmer_004",
    plot_name: "Main Plot",
    area_hectares: 2.0,
    geometry_type: "Point",
    geojson_data: JSON.stringify({ type: "Point", coordinates: [37.7, -3.5] }),
    eudr_deforestation_risk: "UNKNOWN",
    primary_crop: "Beans",
    planting_year: 2023,
    sync_status: "FAILED",
    created_at: daysAgo(38),
    updated_at: daysAgo(2),
  },
  {
    plot_id: "plot_005",
    farmer_id: "farmer_005",
    plot_name: "Lower Plot",
    area_hectares: 4.5,
    geometry_type: "Polygon",
    geojson_data: polygonAround(-3.6, 38.05),
    eudr_deforestation_risk: "PASS",
    primary_crop: "Coffee",
    planting_year: 2019,
    sync_status: "SYNCED",
    created_at: daysAgo(28),
    updated_at: daysAgo(4),
  },
  {
    plot_id: "plot_006",
    farmer_id: "farmer_006",
    plot_name: "New Clearing",
    area_hectares: 6.3,
    geometry_type: "Polygon",
    geojson_data: polygonAround(-3.32, 37.82),
    eudr_deforestation_risk: "WARNING",
    primary_crop: "Macadamia",
    planting_year: 2024,
    sync_status: "PENDING",
    created_at: daysAgo(14),
    updated_at: daysAgo(0),
  },
];

// ── Surveys ─────────────────────────────────────────────────────────

export const surveys: Survey[] = [
  {
    survey_id: "srv_001",
    farmer_id: "farmer_001",
    plot_id: "plot_001",
    schema_id: "default_schema",
    schema_version: 1,
    estimated_yield_kg: 1850,
    pest_infestation_level: "Low",
    survey_duration_seconds: 342,
    confidence_rating: "HIGH",
    sync_status: "SYNCED",
    created_at: daysAgo(3),
  },
  {
    survey_id: "srv_002",
    farmer_id: "farmer_002",
    plot_id: "plot_002",
    schema_id: "default_schema",
    schema_version: 1,
    estimated_yield_kg: 2400,
    pest_infestation_level: "None",
    survey_duration_seconds: 280,
    confidence_rating: "HIGH",
    sync_status: "SYNCED",
    created_at: daysAgo(5),
  },
  {
    survey_id: "srv_003",
    farmer_id: "farmer_003",
    plot_id: "plot_003",
    schema_id: "default_schema",
    schema_version: 1,
    estimated_yield_kg: 950,
    pest_infestation_level: "High",
    survey_duration_seconds: 510,
    confidence_rating: "LOW_ESTIMATE",
    sync_status: "PENDING",
    created_at: daysAgo(1),
  },
  {
    survey_id: "srv_004",
    farmer_id: "farmer_005",
    plot_id: "plot_005",
    schema_id: "default_schema",
    schema_version: 1,
    estimated_yield_kg: 3100,
    pest_infestation_level: "Medium",
    survey_duration_seconds: 395,
    confidence_rating: "HIGH",
    sync_status: "SYNCED",
    created_at: daysAgo(4),
  },
  {
    survey_id: "srv_005",
    farmer_id: "farmer_006",
    plot_id: "plot_006",
    schema_id: "default_schema",
    schema_version: 1,
    estimated_yield_kg: null,
    pest_infestation_level: "Low",
    survey_duration_seconds: 190,
    confidence_rating: "LOW_ESTIMATE",
    sync_status: "PENDING",
    created_at: daysAgo(0),
  },
];

// ── Aggregated stats ────────────────────────────────────────────────

export function getDashboardStats() {
  const pendingSync =
    farmers.filter((f) => f.sync_status !== "SYNCED").length +
    plots.filter((p) => p.sync_status !== "SYNCED").length +
    surveys.filter((s) => s.sync_status !== "SYNCED").length;

  const eudrCompliant = plots.filter(
    (p) => p.eudr_deforestation_risk === "PASS"
  ).length;
  const eudrWarning = plots.filter(
    (p) => p.eudr_deforestation_risk === "WARNING"
  ).length;
  const eudrFail = plots.filter(
    (p) => p.eudr_deforestation_risk === "FAIL" || p.eudr_deforestation_risk === "UNKNOWN"
  ).length;

  const totalAreaHa = plots.reduce((sum, p) => sum + p.area_hectares, 0);
  const totalEstimatedYield = surveys.reduce(
    (sum, s) => sum + (s.estimated_yield_kg || 0),
    0
  );

  return {
    totalFarmers: farmers.length,
    totalPlots: plots.length,
    totalSurveys: surveys.length,
    pendingSync,
    eudrCompliant,
    eudrWarning,
    eudrFail,
    totalAreaHa: Math.round(totalAreaHa * 100) / 100,
    totalEstimatedYield,
  };
}

export function farmerName(id: string): string {
  const f = farmers.find((x) => x.farmer_id === id);
  return f ? `${f.first_name} ${f.last_name}` : id;
}

export function plotName(id: string | null): string {
  if (!id) return "—";
  const p = plots.find((x) => x.plot_id === id);
  return p ? p.plot_name : id;
}

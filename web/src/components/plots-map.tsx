"use client";

import { MapContainer, TileLayer, Polygon, Popup, Marker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { type Plot } from "@/lib/mock-data";
import { farmerName } from "@/lib/mock-data";

// Fix default marker icon for Leaflet in bundlers
const defaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = defaultIcon;

const riskColors: Record<string, string> = {
  PASS: "#2e7d32",
  WARNING: "#f57c00",
  FAIL: "#c62828",
  UNKNOWN: "#9e9e9e",
};

function parseGeoJSON(geojsonStr: string): { latlngs: [number, number][]; center: [number, number]; type: string } | null {
  try {
    const geo = JSON.parse(geojsonStr);
    if (geo.type === "Polygon" && geo.coordinates?.[0]) {
      const ring = geo.coordinates[0] as number[][];
      const latlngs = ring.map(([lng, lat]) => [lat, lng] as [number, number]);
      const center = latlngs.reduce(
        (acc, [lat, lng]) => [acc[0] + lat / latlngs.length, acc[1] + lng / latlngs.length],
        [0, 0]
      ) as [number, number];
      return { latlngs, center, type: "Polygon" };
    }
    if (geo.type === "Point" && geo.coordinates) {
      const [lng, lat] = geo.coordinates as number[];
      return { latlngs: [[lat, lng]], center: [lat, lng], type: "Point" };
    }
  } catch {
    // ignore
  }
  return null;
}

export function PlotsMap({ plots }: { plots: Plot[] }) {
  // Center on the average of all plot centers
  const parsed = plots
    .map((p) => ({ plot: p, geo: parseGeoJSON(p.geojson_data) }))
    .filter((x) => x.geo !== null) as { plot: Plot; geo: NonNullable<ReturnType<typeof parseGeoJSON>> }[];

  const avgCenter: [number, number] = parsed.length
    ? parsed.reduce(
        (acc, { geo }) => [acc[0] + geo.center[0] / parsed.length, acc[1] + geo.center[1] / parsed.length],
        [0, 0]
      )
    : [-3.35, 37.85];

  return (
    <MapContainer
      center={avgCenter}
      zoom={10}
      scrollWheelZoom
      className="h-[600px] w-full rounded-lg border"
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {parsed.map(({ plot, geo }) => {
        const color = riskColors[plot.eudr_deforestation_risk] || "#9e9e9e";
        if (geo.type === "Polygon") {
          return (
            <Polygon
              key={plot.plot_id}
              positions={geo.latlngs}
              pathOptions={{
                color,
                fillColor: color,
                fillOpacity: 0.25,
                weight: 2,
              }}
            >
              <Popup>
                <div className="space-y-1">
                  <p className="font-semibold">{plot.plot_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {farmerName(plot.farmer_id)}
                  </p>
                  <p className="text-xs">{plot.area_hectares} ha · {plot.primary_crop || "Unknown"}</p>
                  <p className="text-xs font-medium" style={{ color }}>
                    EUDR: {plot.eudr_deforestation_risk}
                  </p>
                </div>
              </Popup>
            </Polygon>
          );
        }
        return (
          <Marker key={plot.plot_id} position={geo.center}>
            <Popup>
              <div className="space-y-1">
                <p className="font-semibold">{plot.plot_name}</p>
                <p className="text-xs text-muted-foreground">{farmerName(plot.farmer_id)}</p>
                <p className="text-xs">{plot.area_hectares} ha · {plot.primary_crop || "Unknown"}</p>
                <p className="text-xs font-medium" style={{ color }}>
                  EUDR: {plot.eudr_deforestation_risk}
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

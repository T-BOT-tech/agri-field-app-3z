import { MapPin, Layers, TriangleAlert as AlertTriangle, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchPlots } from "@/lib/api";
import { PlotsMapClient } from "@/components/plots-map-client";
import { farmerName } from "@/lib/mock-data";
import { formatDate } from "@/lib/utils";

export default async function PlotsPage() {
  const allPlots = await fetchPlots();

  const byRisk = {
    PASS: allPlots.filter((p) => p.eudr_deforestation_risk === "PASS"),
    WARNING: allPlots.filter((p) => p.eudr_deforestation_risk === "WARNING"),
    FAIL: allPlots.filter((p) => p.eudr_deforestation_risk === "FAIL" || p.eudr_deforestation_risk === "UNKNOWN"),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Plots
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {allPlots.length} plots mapped · polygon overlays colored by EUDR risk
        </p>
      </div>

      {/* Risk summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">EUDR Compliant</p>
              <p className="text-xl font-bold text-foreground">{byRisk.PASS.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10 text-warning">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Warnings</p>
              <p className="text-xl font-bold text-foreground">{byRisk.WARNING.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Non-compliant / Unknown</p>
              <p className="text-xl font-bold text-foreground">{byRisk.FAIL.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Map */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <CardTitle>Plot Map</CardTitle>
          </div>
          <CardDescription>
            Tap a polygon or marker for plot details. Green = pass, orange = warning, red = fail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PlotsMapClient plots={allPlots} />
        </CardContent>
      </Card>

      {/* Plot list */}
      <Card>
        <CardHeader>
          <CardTitle>All Plots</CardTitle>
          <CardDescription>Sorted by most recently updated</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="grid grid-cols-5 gap-2 border-b pb-2 text-xs font-medium text-muted-foreground">
              <span>Plot</span>
              <span>Farmer</span>
              <span>Area</span>
              <span>Crop</span>
              <span className="text-right">EUDR</span>
            </div>
            {allPlots.map((p) => (
              <div
                key={p.plot_id}
                className="grid grid-cols-5 gap-2 rounded-md py-3 text-sm hover:bg-muted/50"
              >
                <div>
                  <p className="font-medium text-foreground">{p.plot_name}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(p.created_at)}</p>
                </div>
                <span className="text-muted-foreground">{farmerName(p.farmer_id)}</span>
                <span className="text-muted-foreground">{p.area_hectares} ha</span>
                <span className="text-muted-foreground">{p.primary_crop ?? "—"}</span>
                <span className="flex justify-end">
                  <Badge
                    variant={
                      p.eudr_deforestation_risk === "PASS"
                        ? "success"
                        : p.eudr_deforestation_risk === "WARNING"
                        ? "warning"
                        : "destructive"
                    }
                  >
                    {p.eudr_deforestation_risk}
                  </Badge>
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

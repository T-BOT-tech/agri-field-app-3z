import { Users, MapPinned, ClipboardList, RefreshCw, ShieldCheck, TriangleAlert as AlertTriangle, Sprout, Scale } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchDashboardStats, fetchSurveys, fetchPlots, getActiveProjectId } from "@/lib/api";
import { farmerName, plotName } from "@/lib/mock-data";
import { formatDate, formatNumber } from "@/lib/utils";

export default async function DashboardPage() {
  let projectId: string;
  try {
    projectId = await getActiveProjectId();
  } catch (error) {
    return <DashboardUnavailable message={error instanceof Error ? error.message : "authentication_required"} />;
  }

  try {
    const [stats, surveys, allPlots] = await Promise.all([
      fetchDashboardStats(projectId),
      fetchSurveys(projectId),
      fetchPlots(projectId),
    ]);
    const recentSurveys = surveys.slice(0, 5);
    const eudrBreakdown = [
      { label: "Compliant", value: stats.eudrCompliant, tone: "success" as const },
      { label: "Warning", value: stats.eudrWarning, tone: "warning" as const },
      { label: "Non-compliant", value: stats.eudrFail, tone: "destructive" as const },
    ];

    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Dashboard Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Project-scoped field data, sync, and compliance status.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Farmers" value={stats.totalFarmers} icon={Users} hint="Active farmers" />
          <StatCard label="Total Plots" value={stats.totalPlots} icon={MapPinned} hint={`${stats.totalAreaHa} ha mapped`} />
          <StatCard label="Surveys Collected" value={stats.totalSurveys} icon={ClipboardList} hint={`${formatNumber(stats.totalEstimatedYield)} kg est. yield`} />
          <StatCard label="Needs Attention" value={stats.pendingSync} icon={RefreshCw} tone={stats.pendingSync > 0 ? "warning" : "success"} hint={stats.pendingSync > 0 ? "Records not synced" : "All records synced"} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /><CardTitle>EUDR Compliance</CardTitle></div>
              <CardDescription>Deforestation risk across project plots</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {eudrBreakdown.map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${item.tone === "success" ? "bg-success" : item.tone === "warning" ? "bg-warning" : "bg-destructive"}`} /><span className="text-sm font-medium text-foreground">{item.label}</span></div>
                  <span className="text-lg font-bold text-foreground">{item.value}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground"><Scale className="h-4 w-4" />Threshold: 4 ha requires full polygon</div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><div className="flex items-center gap-2"><Sprout className="h-5 w-5 text-primary" /><CardTitle>Recent Surveys</CardTitle></div><CardDescription>Latest submissions from this project</CardDescription></CardHeader>
            <CardContent>
              <div className="space-y-1">
                <div className="grid grid-cols-4 gap-2 border-b pb-2 text-xs font-medium text-muted-foreground"><span>Farmer</span><span>Plot</span><span>Est. Yield</span><span className="text-right">Status</span></div>
                {recentSurveys.map((s) => (
                  <div key={s.survey_id} className="grid grid-cols-4 gap-2 rounded-md py-2.5 text-sm hover:bg-muted/50">
                    <span className="truncate font-medium text-foreground">{farmerName(s.farmer_id)}</span>
                    <span className="truncate text-muted-foreground">{plotName(s.plot_id)}</span>
                    <span className="text-muted-foreground">{s.estimated_yield_kg ? `${formatNumber(s.estimated_yield_kg)} kg` : "—"}</span>
                    <span className="flex justify-end"><Badge variant={s.sync_status === "SYNCED" ? "success" : s.sync_status === "PENDING" ? "warning" : "destructive"}>{s.sync_status}</Badge></span>
                  </div>
                ))}
                {!recentSurveys.length && <p className="py-6 text-center text-sm text-muted-foreground">No surveys recorded for this project.</p>}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-warning" /><CardTitle>Plots Needing Attention</CardTitle></div><CardDescription>Plots with EUDR warnings, failures, or pending sync</CardDescription></CardHeader>
          <CardContent>
            <div className="space-y-1">
              {allPlots.filter((p) => p.eudr_deforestation_risk !== "PASS" || p.sync_status !== "SYNCED").map((p) => (
                <div key={p.plot_id} className="flex flex-col gap-2 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="text-sm font-medium text-foreground">{p.plot_name || p.plot_code || p.plot_id} <span className="text-muted-foreground">· {farmerName(p.farmer_id)}</span></p><p className="text-xs text-muted-foreground">{p.area_hectares} ha · {p.primary_crop || "Unknown crop"} · {formatDate(p.created_at)}</p></div>
                  <div className="flex gap-2"><Badge variant={p.eudr_deforestation_risk === "PASS" ? "success" : p.eudr_deforestation_risk === "WARNING" ? "warning" : "destructive"}>EUDR: {p.eudr_deforestation_risk || "UNKNOWN"}</Badge>{p.sync_status !== "SYNCED" && <Badge variant={p.sync_status === "PENDING" ? "warning" : "destructive"}>{p.sync_status || "UNKNOWN"}</Badge>}</div>
                </div>
              ))}
              {!allPlots.some((p) => p.eudr_deforestation_risk !== "PASS" || p.sync_status !== "SYNCED") && <p className="py-6 text-center text-sm text-muted-foreground">No plots currently need attention.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  } catch (error) {
    return <DashboardUnavailable message={error instanceof Error ? error.message : "api_request_failed"} />;
  }
}

function DashboardUnavailable({ message }: { message: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>Dashboard unavailable</CardTitle><CardDescription>The dashboard requires an authenticated Worker session and an authorized project.</CardDescription></CardHeader>
      <CardContent><p className="text-sm text-muted-foreground">{message}. Configure the server-side session boundary before exposing operational data.</p></CardContent>
    </Card>
  );
}

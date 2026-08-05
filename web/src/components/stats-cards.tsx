import { Users, MapPinned, ClipboardList, RefreshCw } from "lucide-react";
import { StatCard } from "@/components/stat-card";

export interface StatsCardsProps {
  totalFarmers: number;
  totalPlots: number;
  totalSurveys: number;
  pendingSync: number;
  /** Optional hints shown beneath each value. */
  hints?: Partial<{
    farmers: string;
    plots: string;
    surveys: string;
    pendingSync: string;
  }>;
}

/**
 * Four headline stat cards: Total Farmers, Total Plots, Total Surveys, Pending Sync.
 * Each number is provided via props so the component stays presentational and
 * can be dropped into any dashboard layout.
 */
export function StatsCards({
  totalFarmers,
  totalPlots,
  totalSurveys,
  pendingSync,
  hints,
}: StatsCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Total Farmers"
        value={totalFarmers}
        icon={Users}
        hint={hints?.farmers}
      />
      <StatCard
        label="Total Plots"
        value={totalPlots}
        icon={MapPinned}
        hint={hints?.plots}
      />
      <StatCard
        label="Total Surveys"
        value={totalSurveys}
        icon={ClipboardList}
        hint={hints?.surveys}
      />
      <StatCard
        label="Pending Sync"
        value={pendingSync}
        icon={RefreshCw}
        tone={pendingSync > 0 ? "warning" : "success"}
        hint={hints?.pendingSync ?? (pendingSync > 0 ? "Awaiting upload" : "All synced")}
      />
    </div>
  );
}

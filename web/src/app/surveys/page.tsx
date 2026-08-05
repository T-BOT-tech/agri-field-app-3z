"use client";

import { useMemo, useState } from "react";
import { Search, ClipboardList } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { surveys, farmerName, plotName, type SyncStatus } from "@/lib/mock-data";
import { formatDate, formatNumber } from "@/lib/utils";

const syncVariant: Record<SyncStatus, "success" | "warning" | "destructive"> = {
  SYNCED: "success",
  PENDING: "warning",
  FAILED: "destructive",
};

const pestLevels = ["None", "Low", "Medium", "High"];

export default function SurveysPage() {
  const [query, setQuery] = useState("");
  const [pestFilter, setPestFilter] = useState<string>("ALL");
  const [syncFilter, setSyncFilter] = useState<string>("ALL");
  const [confidenceFilter, setConfidenceFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return surveys.filter((s) => {
      const farmer = farmerName(s.farmer_id).toLowerCase();
      const plot = plotName(s.plot_id).toLowerCase();
      const matchesQuery = !q || farmer.includes(q) || plot.includes(q) || s.survey_id.toLowerCase().includes(q);
      const matchesPest = pestFilter === "ALL" || s.pest_infestation_level === pestFilter;
      const matchesSync = syncFilter === "ALL" || s.sync_status === syncFilter;
      const matchesConfidence = confidenceFilter === "ALL" || s.confidence_rating === confidenceFilter;
      return matchesQuery && matchesPest && matchesSync && matchesConfidence;
    });
  }, [query, pestFilter, syncFilter, confidenceFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Surveys
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {surveys.length} collected · {filtered.length} shown
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by farmer, plot, or survey ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={pestFilter} onValueChange={setPestFilter}>
          <SelectTrigger className="w-full lg:w-44">
            <SelectValue placeholder="Pest level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All pest levels</SelectItem>
            {pestLevels.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={syncFilter} onValueChange={setSyncFilter}>
          <SelectTrigger className="w-full lg:w-40">
            <SelectValue placeholder="Sync status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All sync</SelectItem>
            <SelectItem value="SYNCED">Synced</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={confidenceFilter} onValueChange={setConfidenceFilter}>
          <SelectTrigger className="w-full lg:w-44">
            <SelectValue placeholder="Confidence" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All confidence</SelectItem>
            <SelectItem value="HIGH">High</SelectItem>
            <SelectItem value="LOW_ESTIMATE">Low estimate</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Survey ID</TableHead>
              <TableHead>Farmer</TableHead>
              <TableHead>Plot</TableHead>
              <TableHead>Est. Yield</TableHead>
              <TableHead>Pest</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Sync</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <ClipboardList className="h-8 w-8 text-muted-foreground/50" />
                    No surveys match your filters.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((s) => (
                <TableRow key={s.survey_id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {s.survey_id}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {farmerName(s.farmer_id)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{plotName(s.plot_id)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.estimated_yield_kg ? `${formatNumber(s.estimated_yield_kg)} kg` : "—"}
                  </TableCell>
                  <TableCell>
                    {s.pest_infestation_level && (
                      <Badge
                        variant={
                          s.pest_infestation_level === "None" || s.pest_infestation_level === "Low"
                            ? "success"
                            : s.pest_infestation_level === "Medium"
                            ? "warning"
                            : "destructive"
                        }
                      >
                        {s.pest_infestation_level}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.confidence_rating === "HIGH" ? "High" : "Low estimate"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(s.created_at)}</TableCell>
                  <TableCell>
                    <Badge variant={syncVariant[s.sync_status]}>{s.sync_status}</Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

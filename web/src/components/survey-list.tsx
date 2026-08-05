"use client";

import { useMemo, useState } from "react";
import { Sprout, Bug, Calendar, Weight, ClipboardList } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatNumber } from "@/lib/utils";

export interface SurveyListItem {
  survey_id: string;
  farmer_name: string;
  crop: string | null;
  estimated_yield_kg: number | null;
  pest_infestation_level: string | null;
  created_at: string;
}

export interface SurveyListProps {
  surveys: SurveyListItem[];
}

const PEST_LEVELS = ["None", "Low", "Medium", "High"];

/** Maps a pest level to a semantic color token + dot color. */
function pestTone(level: string | null): {
  variant: "success" | "warning" | "destructive" | "secondary";
  dot: string;
} {
  switch (level) {
    case "None":
    case "Low":
      return { variant: "success", dot: "bg-success" };
    case "Medium":
      return { variant: "warning", dot: "bg-warning" };
    case "High":
      return { variant: "destructive", dot: "bg-destructive" };
    default:
      return { variant: "secondary", dot: "bg-muted-foreground" };
  }
}

/**
 * Card-based list of surveys. Each card shows farmer name, crop, estimated
 * yield, date, and a color-coded pest level. Includes a filter bar for crop
 * and pest level.
 */
export function SurveyList({ surveys }: SurveyListProps) {
  const [cropFilter, setCropFilter] = useState("ALL");
  const [pestFilter, setPestFilter] = useState("ALL");

  const crops = useMemo(
    () =>
      Array.from(
        new Set(surveys.map((s) => s.crop).filter((c): c is string => Boolean(c)))
      ).sort(),
    [surveys]
  );

  const filtered = useMemo(
    () =>
      surveys.filter((s) => {
        const matchesCrop = cropFilter === "ALL" || s.crop === cropFilter;
        const matchesPest =
          pestFilter === "ALL" || s.pest_infestation_level === pestFilter;
        return matchesCrop && matchesPest;
      }),
    [surveys, cropFilter, pestFilter]
  );

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select value={cropFilter} onValueChange={setCropFilter}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter by crop">
            <SelectValue placeholder="Crop" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All crops</SelectItem>
            {crops.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={pestFilter} onValueChange={setPestFilter}>
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter by pest level">
            <SelectValue placeholder="Pest level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All pest levels</SelectItem>
            {PEST_LEVELS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground sm:ml-auto">
          {filtered.length} of {surveys.length} shown
        </p>
      </div>

      {/* Cards */}
      {filtered.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border bg-card text-muted-foreground">
          <ClipboardList className="h-8 w-8 text-muted-foreground/50" />
          No surveys match your filters.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => {
            const pest = pestTone(s.pest_infestation_level);
            return (
              <Card key={s.survey_id} className="animate-fade-in">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {s.farmer_name}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {s.survey_id}
                      </p>
                    </div>
                    <Badge variant={pest.variant} className="shrink-0 gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${pest.dot}`} />
                      {s.pest_infestation_level ?? "Unknown"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Sprout className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{s.crop ?? "—"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Weight className="h-4 w-4 shrink-0 text-primary" />
                      <span>
                        {s.estimated_yield_kg
                          ? `${formatNumber(s.estimated_yield_kg)} kg`
                          : "—"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4 shrink-0 text-primary" />
                      <span>{formatDate(s.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Bug className="h-4 w-4 shrink-0 text-primary" />
                      <span>{s.pest_infestation_level ?? "Unknown"} pest</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

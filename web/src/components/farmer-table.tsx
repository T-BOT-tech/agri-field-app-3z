"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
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
import { type Farmer, type Plot, type SyncStatus } from "@/lib/mock-data";

const syncVariant: Record<SyncStatus, "success" | "warning" | "destructive"> = {
  SYNCED: "success",
  PENDING: "warning",
  FAILED: "destructive",
};

const syncLabel: Record<SyncStatus, string> = {
  SYNCED: "Synced",
  PENDING: "Pending",
  FAILED: "Failed",
};

export interface FarmerTableProps {
  farmers: Farmer[];
  /** Optional plots used to compute the per-farmer plot count column. */
  plots?: Plot[];
  /** Row click handler, e.g. navigate to a farmer detail page. */
  onRowClick?: (farmer: Farmer) => void;
}

/**
 * Data table of farmers with a search box and a village filter dropdown.
 * Columns: Name, Village, Phone, Plots Count, Sync Status.
 */
export function FarmerTable({ farmers, plots = [], onRowClick }: FarmerTableProps) {
  const [query, setQuery] = useState("");
  const [village, setVillage] = useState("ALL");

  const villages = useMemo(
    () => Array.from(new Set(farmers.map((f) => f.village_name))).sort(),
    [farmers]
  );

  const plotCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of plots) {
      counts[p.farmer_id] = (counts[p.farmer_id] ?? 0) + 1;
    }
    return counts;
  }, [plots]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return farmers.filter((f) => {
      const matchesQuery =
        !q ||
        `${f.first_name} ${f.last_name} ${f.village_name} ${f.phone_number ?? ""}`
          .toLowerCase()
          .includes(q);
      const matchesVillage = village === "ALL" || f.village_name === village;
      return matchesQuery && matchesVillage;
    });
  }, [farmers, query, village]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, village, or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
            aria-label="Search farmers"
          />
        </div>
        <Select value={village} onValueChange={setVillage}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by village">
            <SelectValue placeholder="Village" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All villages</SelectItem>
            {villages.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Village</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="text-right">Plots</TableHead>
              <TableHead>Sync Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="h-8 w-8 text-muted-foreground/50" />
                    No farmers match your filters.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((f) => (
                <TableRow
                  key={f.farmer_id}
                  onClick={onRowClick ? () => onRowClick(f) : undefined}
                  className={onRowClick ? "cursor-pointer" : undefined}
                >
                  <TableCell className="font-medium text-foreground">
                    {f.first_name} {f.last_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{f.village_name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {f.phone_number ?? "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {plotCounts[f.farmer_id] ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={syncVariant[f.sync_status]}>
                      {syncLabel[f.sync_status]}
                    </Badge>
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

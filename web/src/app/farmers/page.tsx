"use client";

import { useMemo, useState } from "react";
import { Search, Users, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { farmers, type SyncStatus } from "@/lib/mock-data";
import { formatDate } from "@/lib/utils";

const syncVariant: Record<SyncStatus, "success" | "warning" | "destructive"> = {
  SYNCED: "success",
  PENDING: "warning",
  FAILED: "destructive",
};

export default function FarmersPage() {
  const [query, setQuery] = useState("");
  const [syncFilter, setSyncFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return farmers.filter((f) => {
      const matchesQuery =
        !q ||
        `${f.first_name} ${f.last_name} ${f.village_name} ${f.phone_number ?? ""}`
          .toLowerCase()
          .includes(q);
      const matchesSync = syncFilter === "ALL" || f.sync_status === syncFilter;
      return matchesQuery && matchesSync;
    });
  }, [query, syncFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Farmers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {farmers.length} registered · {filtered.length} shown
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4" />
          Add Farmer
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, village, or phone"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={syncFilter} onValueChange={setSyncFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Sync status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            <SelectItem value="SYNCED">Synced</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Village</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Co-op</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Registered</TableHead>
              <TableHead>Sync</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="h-8 w-8 text-muted-foreground/50" />
                    No farmers match your filters.
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((f) => (
                <TableRow key={f.farmer_id}>
                  <TableCell className="font-medium text-foreground">
                    {f.first_name} {f.last_name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{f.village_name}</TableCell>
                  <TableCell className="text-muted-foreground">{f.phone_number ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{f.cooperative_id ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{f.credit_score}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(f.created_at)}</TableCell>
                  <TableCell>
                    <Badge variant={syncVariant[f.sync_status]}>{f.sync_status}</Badge>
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

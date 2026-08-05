"use client";

import { useState } from "react";
import { ChartBar as FileBarChart, Download, ShieldCheck, TriangleAlert as AlertTriangle, FileX, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EudrReportButton } from "@/components/eudr-report-button";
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
import { plots, surveys, farmers, farmerName } from "@/lib/mock-data";
import { formatDate } from "@/lib/utils";

type ReportType = "eudr" | "sync" | "summary";

function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>("eudr");

  const eudrRows = plots.map((p) => ({
    plot_id: p.plot_id,
    plot_name: p.plot_name,
    farmer: farmerName(p.farmer_id),
    area_hectares: p.area_hectares,
    geometry_type: p.geometry_type,
    eudr_risk: p.eudr_deforestation_risk,
    primary_crop: p.primary_crop ?? "",
    created_at: p.created_at,
  }));

  const syncRows = [
    ...farmers.map((f) => ({
      entity_type: "FARMER",
      entity_id: f.farmer_id,
      name: `${f.first_name} ${f.last_name}`,
      sync_status: f.sync_status,
      updated_at: f.updated_at,
    })),
    ...plots.map((p) => ({
      entity_type: "PLOT",
      entity_id: p.plot_id,
      name: p.plot_name,
      sync_status: p.sync_status,
      updated_at: p.updated_at,
    })),
    ...surveys.map((s) => ({
      entity_type: "SURVEY",
      entity_id: s.survey_id,
      name: s.survey_id,
      sync_status: s.sync_status,
      updated_at: s.created_at,
    })),
  ];

  const summaryRows = [
    { metric: "Total Farmers", value: farmers.length },
    { metric: "Total Plots", value: plots.length },
    { metric: "Total Surveys", value: surveys.length },
    {
      metric: "Total Area (ha)",
      value: plots.reduce((s, p) => s + p.area_hectares, 0).toFixed(2),
    },
    {
      metric: "EUDR Compliant",
      value: plots.filter((p) => p.eudr_deforestation_risk === "PASS").length,
    },
    {
      metric: "EUDR Warnings",
      value: plots.filter((p) => p.eudr_deforestation_risk === "WARNING").length,
    },
    {
      metric: "EUDR Non-compliant",
      value: plots.filter(
        (p) => p.eudr_deforestation_risk === "FAIL" || p.eudr_deforestation_risk === "UNKNOWN"
      ).length,
    },
    {
      metric: "Pending Sync",
      value: syncRows.filter((r) => r.sync_status !== "SYNCED").length,
    },
  ];

  const handleDownload = () => {
    if (reportType === "eudr") {
      const header = ["Plot ID", "Plot Name", "Farmer", "Area (ha)", "Geometry", "EUDR Risk", "Primary Crop", "Created At"];
      const rows = eudrRows.map((r) => [
        r.plot_id, r.plot_name, r.farmer, r.area_hectares, r.geometry_type, r.eudr_risk, r.primary_crop, r.created_at,
      ]);
      downloadCSV(`eudr-compliance-${Date.now()}.csv`, [header, ...rows]);
    } else if (reportType === "sync") {
      const header = ["Entity Type", "Entity ID", "Name", "Sync Status", "Updated At"];
      const rows = syncRows.map((r) => [r.entity_type, r.entity_id, r.name, r.sync_status, r.updated_at]);
      downloadCSV(`sync-status-${Date.now()}.csv`, [header, ...rows]);
    } else {
      const header = ["Metric", "Value"];
      const rows = summaryRows.map((r) => [r.metric, String(r.value)]);
      downloadCSV(`summary-${Date.now()}.csv`, [header, ...rows]);
    }
  };

  const generateEudrPdf = () => {
    const rows = eudrRows
      .map(
        (r) => `
          <tr>
            <td>${r.plot_name}</td>
            <td>${r.farmer}</td>
            <td>${r.area_hectares} ha</td>
            <td>${r.geometry_type}</td>
            <td>${r.primary_crop || "—"}</td>
            <td class="risk risk-${r.eudr_risk}">${r.eudr_risk}</td>
          </tr>`
      )
      .join("");

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>EUDR Compliance Report</title>
          <style>
            * { font-family: -apple-system, Segoe UI, Roboto, sans-serif; color: #14261c; }
            body { margin: 32px; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            p.sub { color: #5a6b60; margin: 0 0 24px; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #d8e0da; }
            th { text-transform: uppercase; font-size: 10px; letter-spacing: .04em; color: #5a6b60; }
            .risk { font-weight: 700; }
            .risk-PASS { color: #2e7d32; }
            .risk-WARNING { color: #b26a00; }
            .risk-FAIL, .risk-UNKNOWN { color: #c62828; }
          </style>
        </head>
        <body>
          <h1>EUDR Compliance Report</h1>
          <p class="sub">Generated ${new Date().toLocaleString()} · Threshold: 4 ha requires full polygon</p>
          <table>
            <thead>
              <tr><th>Plot</th><th>Farmer</th><th>Area</th><th>Geometry</th><th>Crop</th><th>EUDR Risk</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>`;

    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
  };

  const eudrStats = {
    pass: plots.filter((p) => p.eudr_deforestation_risk === "PASS").length,
    warning: plots.filter((p) => p.eudr_deforestation_risk === "WARNING").length,
    fail: plots.filter(
      (p) => p.eudr_deforestation_risk === "FAIL" || p.eudr_deforestation_risk === "UNKNOWN"
    ).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate and download compliance reports as CSV.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="eudr">EUDR Compliance</SelectItem>
              <SelectItem value="sync">Sync Status</SelectItem>
              <SelectItem value="summary">Summary</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleDownload}>
            <Download className="h-4 w-4" />
            Download CSV
          </Button>
          {reportType === "eudr" && (
            <EudrReportButton onGenerate={generateEudrPdf} label="Download PDF" />
          )}
        </div>
      </div>

      {/* EUDR compliance cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Compliant</p>
              <p className="text-xl font-bold text-foreground">{eudrStats.pass}</p>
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
              <p className="text-xl font-bold text-foreground">{eudrStats.warning}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <FileX className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Non-compliant</p>
              <p className="text-xl font-bold text-foreground">{eudrStats.fail}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Report preview */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileBarChart className="h-5 w-5 text-primary" />
            <CardTitle>
              {reportType === "eudr"
                ? "EUDR Compliance Report"
                : reportType === "sync"
                ? "Sync Status Report"
                : "Summary Report"}
            </CardTitle>
          </div>
          <CardDescription>
            {reportType === "eudr"
              ? "Per-plot deforestation risk status. Threshold: 4 ha requires full polygon."
              : reportType === "sync"
              ? "Sync queue status across all entities."
              : "High-level platform metrics."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reportType === "eudr" && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plot</TableHead>
                  <TableHead>Farmer</TableHead>
                  <TableHead>Area</TableHead>
                  <TableHead>Geometry</TableHead>
                  <TableHead>Crop</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>EUDR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eudrRows.map((r) => (
                  <TableRow key={r.plot_id}>
                    <TableCell className="font-medium text-foreground">{r.plot_name}</TableCell>
                    <TableCell className="text-muted-foreground">{r.farmer}</TableCell>
                    <TableCell className="text-muted-foreground">{r.area_hectares} ha</TableCell>
                    <TableCell className="text-muted-foreground">{r.geometry_type}</TableCell>
                    <TableCell className="text-muted-foreground">{r.primary_crop || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.eudr_risk === "PASS"
                            ? "success"
                            : r.eudr_risk === "WARNING"
                            ? "warning"
                            : "destructive"
                        }
                      >
                        {r.eudr_risk}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {reportType === "sync" && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {syncRows.map((r, i) => (
                  <TableRow key={`${r.entity_id}-${i}`}>
                    <TableCell className="text-muted-foreground">{r.entity_type}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.entity_id}</TableCell>
                    <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(r.updated_at)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          r.sync_status === "SYNCED"
                            ? "success"
                            : r.sync_status === "PENDING"
                            ? "warning"
                            : "destructive"
                        }
                      >
                        {r.sync_status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {reportType === "summary" && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaryRows.map((r) => (
                  <TableRow key={r.metric}>
                    <TableCell className="font-medium text-foreground">{r.metric}</TableCell>
                    <TableCell className="text-right text-lg font-bold text-foreground">{r.value}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5" />
        Reports are generated from current platform data. Connect the Cloudflare Worker API to pull live records.
      </div>
    </div>
  );
}

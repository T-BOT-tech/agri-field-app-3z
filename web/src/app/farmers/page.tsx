"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FarmerTable } from "@/components/farmer-table";
import { farmers, plots } from "@/lib/mock-data";

export default function FarmersPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Farmers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {farmers.length} registered · search and filter by village
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4" />
          Add Farmer
        </Button>
      </div>

      <FarmerTable farmers={farmers} plots={plots} />
    </div>
  );
}

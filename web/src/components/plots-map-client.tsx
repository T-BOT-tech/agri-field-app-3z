"use client";

import dynamic from "next/dynamic";
import { type Plot } from "@/lib/mock-data";

const PlotsMapInner = dynamic(
  () => import("@/components/plots-map").then((m) => m.PlotsMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] w-full items-center justify-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">
        Loading map…
      </div>
    ),
  }
);

export function PlotsMapClient({ plots }: { plots: Plot[] }) {
  return <PlotsMapInner plots={plots} />;
}

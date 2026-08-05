"use client";

import { useState } from "react";
import { Download, Loader as Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface EudrReportButtonProps
  extends Omit<ButtonProps, "onClick" | "children"> {
  /** Called when the button is pressed. May be async (e.g. build + download a PDF). */
  onGenerate: () => void | Promise<void>;
  label?: string;
  loadingLabel?: string;
}

/**
 * Button that triggers PDF report generation via the provided `onGenerate`
 * callback. Shows a download icon and a spinner while the (optionally async)
 * generation is in progress, and is disabled to prevent duplicate triggers.
 */
export function EudrReportButton({
  onGenerate,
  label = "Download EUDR Report",
  loadingLabel = "Generating…",
  disabled,
  ...props
}: EudrReportButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (loading) return;
    try {
      setLoading(true);
      await onGenerate();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handleClick} disabled={disabled || loading} {...props}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      {loading ? loadingLabel : label}
    </Button>
  );
}

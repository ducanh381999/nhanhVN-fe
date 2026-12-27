import React from "react";
import { Badge } from "@/components/ui/badge";

/** Green read-only labels of an invoice (BR-068): no remove control. */
export function LabelChips({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Nhãn">
      {labels.map((label, i) => (
        <li key={`${label}-${i}`}>
          <Badge variant="success" className="wrap-anywhere">
            {label}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

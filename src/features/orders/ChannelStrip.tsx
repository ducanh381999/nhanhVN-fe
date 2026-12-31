import React from "react";
import { Button, buttonClasses } from "@/components/ui/button";

const UNSUPPORTED = "Chưa hỗ trợ";
const OWN_CHANNELS = "Đơn ngoại sàn";
const MARKETPLACES = ["Shopee", "Tiktok", "Lazada", "Tiki"] as const;

/**
 * The channel strip of SCR-034 (BR-112, AC-023-5). Static: "Đơn ngoại sàn" is selected and stands for
 * the orders of the system's own channels; the four marketplace buttons are disabled with the hint
 * "Chưa hỗ trợ" and open nothing, because no marketplace is imported. Filtering the own channels one
 * by one is the drawer field Kênh bán.
 */
export function ChannelStrip() {
  return (
    <div role="group" aria-label="Sàn thương mại" className="flex flex-wrap gap-3">
      <button
        type="button"
        aria-pressed="true"
        className={buttonClasses("secondary", "md", "border-accent bg-accent-subtle text-accent-ink hover:bg-accent-subtle")}
      >
        {OWN_CHANNELS}
      </button>
      {MARKETPLACES.map((name) => (
        <Button key={name} type="button" variant="secondary" disabled title={UNSUPPORTED}>
          {name}
        </Button>
      ))}
    </div>
  );
}

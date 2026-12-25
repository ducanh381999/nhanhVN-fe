"use client";

import React from "react";
import { DashboardCard } from "./DashboardCard";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * BalancesCard — Card 4.
 * "Số dư ví" placeholder (EP-018 removed by PO; no data source).
 * HO-062 §E: title "Chưa hỗ trợ", description explains scope removal.
 */
export function BalancesCard() {
  return (
    <DashboardCard id="balances" title="Số dư ví" state="success">
      <EmptyState
        className="py-8"
        title="Chưa hỗ trợ"
        description="Chưa có nguồn dữ liệu số dư (EP-018 đã bỏ khỏi phạm vi)."
      />
    </DashboardCard>
  );
}

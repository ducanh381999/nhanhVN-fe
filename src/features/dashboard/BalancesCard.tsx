"use client";

import React from "react";
import { DashboardCard } from "./DashboardCard";

/**
 * BalancesCard — Card 4.
 * "Số dư ví" placeholder (EP-018 removed by PO; no data source).
 */
export function BalancesCard() {
  return (
    <DashboardCard
      id="balances"
      title="Số dư ví"
      state="unavailable"
    />
  );
}

"use client";

/**
 * DashboardScreen — SCR-002, 6-card grid.
 * AC-SCR002-1..4, AC-SCR002-6, AC-SCR002-7.
 * Layout: 1 col mobile, 2 col ≥ xl (1280 px); no horizontal scroll.
 */
import React from "react";
import { PageContainer } from "@/components/layout/page-container";
import { SummaryCard } from "./SummaryCard";
import { RevenueChartCard } from "./RevenueChartCard";
import { OrderStatusCard } from "./OrderStatusCard";
import { BalancesCard } from "./BalancesCard";
import { TopProductsCard } from "./TopProductsCard";
import { InventoryCard } from "./InventoryCard";

export function DashboardScreen() {
  return (
    <main aria-label="Tổng quan">
      <PageContainer title="Tổng quan">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Row 1: Summary (full width) */}
          <SummaryCard />

          {/* Row 2: Revenue chart (full width) */}
          <RevenueChartCard />

          {/* Row 3: Order status + Inventory */}
          <OrderStatusCard />
          <InventoryCard />

          {/* Row 4: Top products (full width) + Balances */}
          <TopProductsCard />
          <BalancesCard />
        </div>
      </PageContainer>
    </main>
  );
}

"use client";

import React from "react";
import { formatCompactVnd, formatVnd } from "@/lib/format/number";
import { formatDayMonth } from "@/lib/format/date";
import type { RevenueChart as RevenueChartData } from "./order-domain-types";

/** Fixed 6-colour palette for channel bars */
const CHANNEL_COLORS = [
  "#6366f1", // indigo-500
  "#22c55e", // green-500
  "#f59e0b", // amber-500
  "#ef4444", // red-500
  "#3b82f6", // blue-500
  "#a855f7", // purple-500
];

interface RevenueChartProps {
  data: RevenueChartData;
}

export function RevenueChart({ data }: RevenueChartProps) {
  const { channels, data: entries } = data;

  // Max revenue across all days (for Y axis scaling)
  const maxRevenue = Math.max(
    ...entries.flatMap((e) => e.byChannel.map((b) => b.revenue)),
    0,
  );

  // 5 Y-axis ticks: 0, max/4, max/2, 3max/4, max
  const yTicks =
    maxRevenue === 0
      ? [0]
      : [0, maxRevenue / 4, maxRevenue / 2, (3 * maxRevenue) / 4, maxRevenue];

  const BAR_WIDTH = 12;
  const GROUP_GAP = 4;
  const groupWidth = channels.length * (BAR_WIDTH + 2) + GROUP_GAP;

  return (
    <figure>
      <figcaption className="text-xs font-medium text-gray-700 mb-2">
        Doanh thu theo kênh
      </figcaption>

      {/* Chart area */}
      <div className="relative flex gap-2">
        {/* Y axis */}
        <div className="flex flex-col-reverse justify-between text-xs text-gray-400 w-16 text-right pr-1">
          {yTicks.map((v, i) => (
            <span key={i}>{formatCompactVnd(v)}</span>
          ))}
        </div>

        {/* Bars */}
        <div className="flex-1 overflow-x-auto">
          <div
            className="flex items-end gap-1"
            style={{ minWidth: entries.length * groupWidth }}
          >
            {entries.map((entry) => (
              <div
                key={entry.date}
                className="flex flex-col items-center"
                style={{ width: groupWidth }}
              >
                {/* Bar group */}
                <div className="flex items-end gap-0.5" style={{ height: 120 }}>
                  {channels.map((ch, ci) => {
                    const byChannel = entry.byChannel[ci];
                    const rev = byChannel?.revenue ?? 0;
                    const heightPct =
                      maxRevenue > 0 ? (rev / maxRevenue) * 100 : 0;
                    return (
                      <div
                        key={ch.id}
                        title={`${ch.name} ${formatDayMonth(entry.date)}: ${formatVnd(rev)}`}
                        style={{
                          width: BAR_WIDTH,
                          height: `${heightPct}%`,
                          backgroundColor: CHANNEL_COLORS[ci % CHANNEL_COLORS.length],
                          minHeight: rev > 0 ? 2 : 0,
                        }}
                        className="rounded-t"
                      />
                    );
                  })}
                </div>
                {/* X label */}
                <span className="mt-1 text-xs text-gray-400 whitespace-nowrap">
                  {formatDayMonth(entry.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3">
        {channels.map((ch, ci) => (
          <div key={ch.id} className="flex items-center gap-1 text-xs text-gray-600">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{
                backgroundColor: CHANNEL_COLORS[ci % CHANNEL_COLORS.length],
              }}
            />
            {ch.name}
          </div>
        ))}
      </div>

      {/* Screen reader table */}
      <table className="sr-only">
        <caption>Doanh thu theo kênh và ngày</caption>
        <thead>
          <tr>
            <th scope="col">Ngày</th>
            {channels.map((ch) => (
              <th key={ch.id} scope="col">
                {ch.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.date}>
              <td>{formatDayMonth(entry.date)}</td>
              {channels.map((ch, ci) => (
                <td key={ch.id}>{formatVnd(entry.byChannel[ci]?.revenue ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

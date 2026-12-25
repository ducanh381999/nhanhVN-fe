"use client";

import React from "react";
import { formatCompactVnd, formatVnd } from "@/lib/format/number";
import { formatDayMonth } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import type { RevenueChart as RevenueChartData } from "./order-domain-types";

/**
 * Series fills (design-direction section 6 rows 5 and 11, P-8): the channel with the most
 * revenue in the period leads in the accent, every other channel takes a step of the neutral
 * text ramp (each step keeps 3:1 against the card). No hue stands for a channel, so red never
 * reads as an error. Full class names so Tailwind finds them; the list repeats after four
 * non-lead channels, and the bar title and the screen-reader table still name every series.
 */
const LEAD_FILL = "bg-accent";
const NEUTRAL_FILLS = ["bg-text", "bg-text/80", "bg-text/65", "bg-text/55"] as const;

/** Index of the channel with the highest total revenue, or -1 when nothing was sold. */
function leadChannelIndex(data: RevenueChartData): number {
  let lead = -1;
  let best = 0;
  data.channels.forEach((_, ci) => {
    const total = data.data.reduce((sum, e) => sum + (e.byChannel[ci]?.revenue ?? 0), 0);
    if (total > best) {
      best = total;
      lead = ci;
    }
  });
  return lead;
}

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

  const leadIndex = leadChannelIndex(data);
  let neutralCount = 0;
  const fills = channels.map((_, ci) =>
    ci === leadIndex ? LEAD_FILL : NEUTRAL_FILLS[neutralCount++ % NEUTRAL_FILLS.length],
  );

  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium text-text-2">
        Doanh thu theo kênh
      </figcaption>

      {/* Chart area */}
      {/* Plot is hidden from screen readers; the sr-only table below carries the same data (F-184) */}
      <div aria-hidden="true" className="relative flex gap-2">
        {/* Y axis: 5 labels, centred on the grid lines (box is 12px taller than the plot) */}
        <div className="-mt-1.5 flex h-33 w-16 flex-col-reverse justify-between pr-1 text-right font-mono text-xs leading-none tabular-nums text-text-3">
          {yTicks.map((v, i) => (
            <span key={i}>{formatCompactVnd(v)}</span>
          ))}
        </div>

        {/* Bars */}
        <div className="flex-1 overflow-x-auto">
          <div className="relative w-max min-w-full">
            {/* Muted grid, one hairline per Y tick */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 flex h-30 flex-col-reverse justify-between"
            >
              {yTicks.map((_, i) => (
                <div key={i} className="border-t border-line" />
              ))}
            </div>

            <div className="relative flex items-end gap-1">
              {entries.map((entry) => (
                <div
                  key={entry.date}
                  className="flex min-w-10 shrink-0 flex-col items-center"
                >
                  {/* Bar group */}
                  <div className="flex h-30 items-end gap-0.5">
                    {channels.map((ch, ci) => {
                      const byChannel = entry.byChannel[ci];
                      const rev = byChannel?.revenue ?? 0;
                      const heightPct =
                        maxRevenue > 0 ? (rev / maxRevenue) * 100 : 0;
                      return (
                        <div
                          key={ch.id}
                          title={`${ch.name} ${formatDayMonth(entry.date)}: ${formatVnd(rev)}`}
                          // Data-driven bar height: the one inline value, it cannot be a class.
                          style={{ height: `${heightPct}%` }}
                          className={cn(
                            "w-3 rounded-t-sm",
                            fills[ci],
                            rev > 0 && "min-h-0.5",
                          )}
                        />
                      );
                    })}
                  </div>
                  {/* X label */}
                  <span className="mt-2 whitespace-nowrap font-mono text-xs tabular-nums text-text-3">
                    {formatDayMonth(entry.date)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        {channels.map((ch, ci) => (
          <div
            key={ch.id}
            className={cn(
              "flex items-center gap-2 text-xs",
              ci === leadIndex ? "font-medium text-text" : "text-text-2",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("inline-block size-3 rounded-sm", fills[ci])}
            />
            {ch.name}
          </div>
        ))}
      </div>

      {/* Screen reader table */}
      <div className="sr-only">
      <table>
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
      </div>
    </figure>
  );
}

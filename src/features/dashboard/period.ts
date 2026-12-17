/**
 * Dashboard period presets.
 * ADR-019: business dates in Asia/Ho_Chi_Minh.
 */
import { addDays, businessToday } from "@/lib/format/date";

export type PeriodPreset = "today" | "7d" | "14d" | "30d";

export interface PresetOption {
  value: PeriodPreset;
  label: string;
}

export const PERIOD_PRESETS: PresetOption[] = [
  { value: "today", label: "Hôm nay" },
  { value: "7d", label: "7 ngày" },
  { value: "14d", label: "14 ngày" },
  { value: "30d", label: "30 ngày" },
];

const PRESET_DAYS: Record<PeriodPreset, number> = {
  today: 1,
  "7d": 7,
  "14d": 14,
  "30d": 30,
};

/**
 * presetRange — returns the { from, to } date range for a preset.
 * `today` is a business date string "YYYY-MM-DD"; defaults to businessToday().
 */
export function presetRange(
  preset: PeriodPreset,
  today: string = businessToday(),
): { from: string; to: string } {
  const n = PRESET_DAYS[preset];
  return {
    from: addDays(today, -(n - 1)),
    to: today,
  };
}

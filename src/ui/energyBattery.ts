import { getEnergyStatus, type EnergyState, type EnergyStatus } from "../core/types.ts";

export interface EnergyBatteryViewModel {
  readonly ratio: number;
  readonly percent: number;
  readonly status: EnergyStatus;
  readonly colorHex: string;
  readonly colorInt: number;
  readonly label: string;
}

export const ENERGY_STATUS_COLORS: Readonly<
  Record<EnergyStatus, { readonly hex: string; readonly int: number }>
> = {
  green: { hex: "#4dff88", int: 0x4dff88 },
  yellow: { hex: "#ffd93d", int: 0xffd93d },
  red: { hex: "#ff6b6b", int: 0xff6b6b },
};

/**
 * Computes the battery fill ratio, displayed percentage, and threshold color
 * from the canonical core EnergyState so text and graphic stay synchronized.
 */
export function buildEnergyBatteryView(energy: EnergyState): EnergyBatteryViewModel {
  const safeMax = Number.isFinite(energy.max) && energy.max > 0 ? energy.max : 0;
  const rawCurrent = Number.isFinite(energy.current) ? energy.current : 0;
  const clampedCurrent = safeMax > 0 ? Math.max(0, Math.min(safeMax, rawCurrent)) : 0;
  const ratio = safeMax > 0 ? clampedCurrent / safeMax : 0;
  const percent = Math.round(ratio * 100);
  const status = getEnergyStatus({ current: clampedCurrent, max: safeMax });
  const colors = ENERGY_STATUS_COLORS[status];
  return {
    ratio,
    percent,
    status,
    colorHex: colors.hex,
    colorInt: colors.int,
    label: `Energy ${percent}%`,
  };
}

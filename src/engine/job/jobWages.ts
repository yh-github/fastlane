/** A full shift pays 8 hours of wage, whatever its cost in game hours. */
const PAID_HOURS_PER_SHIFT = 8;

/**
 * Gross pay for a shift, before rent garnishing. Shared by the engine and every
 * view that previews pay, so the quoted amount is always the amount earned.
 */
export function calcShiftPay(
  hourlyWage: number,
  hoursWorked: number,
  shiftCost: number,
  multiplier: number = 1
): number {
  return Math.floor(Math.floor(hourlyWage * PAID_HOURS_PER_SHIFT * multiplier) * (hoursWorked / shiftCost));
}

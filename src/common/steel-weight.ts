/** Standard carbon steel density (kg/m³) for ST37, ST52, CK45 */
const STEEL_DENSITY_KG_PER_M3 = 7850;

export function calculateSteelWeightKg(
  thicknessMm: number,
  widthMm: number,
  heightMm: number,
): number {
  const volumeM3 =
    (thicknessMm / 1000) * (widthMm / 1000) * (heightMm / 1000);
  return roundWeightKg(volumeM3 * STEEL_DENSITY_KG_PER_M3);
}

export function roundWeightKg(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Small statistics helpers (pure, tested). */

/** Two-proportion z-test: is rate a/n1 different from b/n2? Returns the two-sided p-value. */
export function proportionTest(a: number, n1: number, b: number, n2: number): number | null {
  if (n1 < 1 || n2 < 1) return null;
  const p1 = a / n1, p2 = b / n2, p = (a + b) / (n1 + n2);
  const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (se === 0) return null;
  const z = Math.abs(p1 - p2) / se;
  // Normal CDF approximation (Abramowitz–Stegun 7.1.26).
  const t = 1 / (1 + 0.3275911 * (z / Math.SQRT2));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return Math.max(0, Math.min(1, 1 - erf));
}

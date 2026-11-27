/** Returns the Tailwind color class for a given budget percentage. */
export function getBudgetColorClass(pct: number): string {
  if (pct >= 35) return 'text-red-700';
  if (pct >= 20) return 'text-amber-700';
  return 'text-teal-700';
}

/** Returns the Tailwind background color class for a budget bar segment. */
export function getBudgetBgClass(pct: number): string {
  if (pct >= 35) return 'bg-red-700';
  if (pct >= 20) return 'bg-amber-600';
  return 'bg-teal-700';
}

/** Returns the fill color string for SVG elements based on budget percentage. */
export function getBudgetFillColor(pct: number): string {
  if (pct >= 35) return '#B91C1C';
  if (pct >= 20) return '#B45309';
  return '#0F766E';
}

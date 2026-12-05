/** Arrow-key behaviour of a radio group. Returns the newly checked index, or null. */
export function radioKeyTarget(key: string, index: number, count: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** Arrow-key movement in a grid with this many columns. Returns the new index, or null. */
export function gridKeyTarget(
  key: string,
  index: number,
  count: number,
  columns: number,
): number | null {
  const steps: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
    Home: -index,
    End: count - 1 - index,
  };
  const step = steps[key];
  if (step === undefined) return null;
  const target = index + step;
  // Down from the row above a shorter last row lands on its last card.
  if (key === 'ArrowDown' && target >= count) {
    return Math.floor(index / columns) < Math.floor((count - 1) / columns) ? count - 1 : index;
  }
  return target < 0 || target >= count ? index : target;
}

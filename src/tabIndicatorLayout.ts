// Width is the measured track after any padding or safe-area insets.
export function tabIndicatorLayout(
  width: number,
  count: number,
  gap = 0,
  itemWidth?: number,
  markerWidth?: number,
) {
  if (width <= 0 || count < 1) return null;
  // Learn spaces fixed-size buttons apart. The other strips use equal flex cells.
  const cell = itemWidth === undefined
    ? (width - gap * (count - 1)) / count
    : Math.min(itemWidth, width / count);
  if (cell <= 0) return null;
  const mark = markerWidth ?? cell;
  return {
    start: (cell - mark) / 2,
    width: mark,
    stride: count > 1 ? (width - cell) / (count - 1) : 0,
  };
}

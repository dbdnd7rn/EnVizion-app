// Only the covered part of the screen needs padding. Android may already
// have resized the window by the full height of the keyboard.
export function keyboardOverlap(bottom: number, visibleBottom: number, limit: number) {
  if (![bottom, visibleBottom, limit].every(Number.isFinite) || limit <= 0) return 0;
  const hidden = bottom - visibleBottom;
  return hidden < 1 ? 0 : Math.min(Math.ceil(hidden), limit);
}

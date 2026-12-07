/** Single-row signage tables specify a unit rate, not a quantity tier. */
export function selectQuantityRow<T extends { qty: number | string }>(
  rows: T[] | undefined, selectedIndex: number, activeIndex: number,
  quantity: number, unitSignage: boolean,
): T | undefined {
  if (unitSignage && rows?.length === 1 && rows[0].qty === 1) return rows[0]
  return selectedIndex === -1
    ? rows?.find(row => typeof row.qty === 'number' && row.qty === quantity)
    : rows?.[activeIndex]
}

/** Keep a supported quantity; otherwise select the first available preset. */
export function normalizePresetQuantity(quantity: number, presets: readonly number[]): number | undefined {
  return presets.includes(quantity) ? quantity : presets[0]
}

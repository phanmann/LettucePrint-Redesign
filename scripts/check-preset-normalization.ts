import assert from 'node:assert/strict'
import { normalizePresetQuantity } from '../src/lib/preset-quantity'
const quote = [100, 250, 500, 1000, 2500, 5000]
const priced = [100, 250, 500, 1000, 2500]
assert.equal(normalizePresetQuantity(5000, priced), 100)
assert.equal(normalizePresetQuantity(100, quote), 100)
assert.equal(normalizePresetQuantity(2500, priced), 2500)
assert.equal(normalizePresetQuantity(2500, quote), 2500)
assert.equal(normalizePresetQuantity(5000, quote), 5000)
assert.equal(normalizePresetQuantity(100, []), undefined)
console.log('Preset tier normalization PASS')

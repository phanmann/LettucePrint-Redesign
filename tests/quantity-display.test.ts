import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unitPriceLabel } from '../src/lib/unit-price.ts'
assert.equal(unitPriceLabel(12500, 500), '$0.25 / unit')
for (const [total, qty] of [[NaN,100],[100,0],[0,100],[-100,100],[100,Infinity]]) assert.equal(unitPriceLabel(total,qty),'Pricing by quote')
assert.equal(unitPriceLabel(100,1000),'$0.0010 / unit')
const source=readFileSync('src/components/shop/ProductOrderPage.tsx','utf8')
assert.ok(source.indexOf('{/* Qty selector') < source.indexOf('{/* Option groups */}'))
console.log('Quantity display regression checks passed')

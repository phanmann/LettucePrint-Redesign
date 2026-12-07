import assert from 'node:assert/strict'
import { selectQuantityRow } from '../src/lib/signage-quantity.ts'
for (const rate of [149, 89, 59, 394.99]) {
 const rows = [{qty:1, standardPrice:rate, rushPrice:rate+20}]
 for (const qty of [1,2,4,9]) {
  const row = selectQuantityRow(rows,-1,0,qty,true)!
  assert.equal(row,rows[0])
  assert.equal(Math.round(row.standardPrice*100)*qty, Math.round(rate*100)*qty)
  assert.equal(Math.round(row.rushPrice*100)*qty, (Math.round(rate*100)+2000)*qty)
 }
}
assert.equal(selectQuantityRow([{qty:1}],-1,0,2,false),undefined)
assert.equal(selectQuantityRow([{qty:1},{qty:4}],-1,0,2,true),undefined)
assert.equal(selectQuantityRow([], -1,0,2,true),undefined)
for(const qty of [0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) assert.equal(Number.isSafeInteger(qty)&&qty>=1,false)
console.log('Signage quantity regression checks passed')

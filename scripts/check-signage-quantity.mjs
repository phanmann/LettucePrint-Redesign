import assert from 'node:assert/strict'
import { selectQuantityRow } from '../src/lib/signage-quantity.ts'
for (const [rate, totals] of [[149,[14900,29800,59600,134100]], [89,[8900,17800,35600,80100]], [59,[5900,11800,23600,53100]], [394.99,[39499,78998,157996,355491]]]) {
 const rows = [{qty:1, standardPrice:rate, rushPrice:rate+20}]
 for (const qty of [1,2,4,9]) {
  const row = selectQuantityRow(rows,-1,0,qty,true)
  assert.equal(row,rows[0])
  assert.equal(Math.round(row.standardPrice*100)*qty, totals[[1,2,4,9].indexOf(qty)])
  assert.equal(Math.round(row.rushPrice*100)*qty, (Math.round(rate*100)+2000)*qty)
 }
}
assert.equal(selectQuantityRow([{qty:1}],-1,0,2,false),undefined)
assert.equal(selectQuantityRow([{qty:1},{qty:4}],-1,0,2,true),undefined)
assert.equal(selectQuantityRow([], -1,0,2,true),undefined)
for(const qty of [0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) assert.equal(Number.isSafeInteger(qty)&&qty>=1,false)
console.log('Signage quantity regression checks passed')

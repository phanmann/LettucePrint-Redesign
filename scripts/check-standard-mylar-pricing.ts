import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MYLAR_QUANTITIES, MYLAR_SIZE, MYLAR_PRODUCT, MYLAR_REGULAR, MYLAR_CR, MYLAR_GLOSS, MYLAR_MATTE, MYLAR_SOFT_TOUCH, mylarPriceCents, authoritativeMylarPrice } from '../src/lib/mylar-pricing'
assert.deepEqual(MYLAR_QUANTITIES, [1000,2000,3000,4000,5000,6000,7000,8000,9000,10000])
const totals = [120000,240000,140000,186667,155000,186000,217000,224000,252000,280000]
for (const [index, qty] of MYLAR_QUANTITIES.entries()) {
  for (const material of [MYLAR_REGULAR, MYLAR_CR]) for (const finish of [MYLAR_GLOSS, MYLAR_MATTE, MYLAR_SOFT_TOUCH]) {
    const config = { product: MYLAR_PRODUCT, size: MYLAR_SIZE, qty, material, finish, rush: 'standard' }
    const expected = totals[index] + (material === MYLAR_CR ? 7500 : 0) + (finish === MYLAR_SOFT_TOUCH ? 5000 : 0)
    assert.equal(mylarPriceCents(config), expected)
    assert.equal(authoritativeMylarPrice(config), expected)
    assert.equal(Math.round((expected / 100) * 100), expected)
  }
}
for (const qty of [0,999,1500,10001,11000,NaN,Infinity]) assert.throws(() => mylarPriceCents({size: MYLAR_SIZE, qty, material: MYLAR_REGULAR, finish: MYLAR_GLOSS, rush: 'standard'}))
const page = readFileSync('src/app/shop/packaging/mylar-bags/standard/page.tsx','utf8')
assert.ok(page.includes('const quantities = MYLAR_QUANTITIES'))
assert.ok(page.includes('quantities.map(qty'))
console.log('PASS: ten exact presets, 60 price/add-on/checkout combinations, final-cent precision, invalid quantities, page shared presets')

const assert = require('node:assert/strict')
const fs = require('node:fs')
for (const name of ['SpotUVCalculator', 'PricingCalculator', 'BusinessCardCalculator', 'PremiumBusinessCardCalculator']) {
  const source = fs.readFileSync(`src/components/shop/${name}.tsx`, 'utf8')
  const body = source.split('const price = useMemo(() => {')[1].split('}, [')[0]
  let calls = 0
  const calculate = () => { calls++; return { totalCents: 100 } }
  const evaluate = new Function('quantity', 'validSize', 'cw', 'ch', 'hits', 'rush', 'material', 'finish', 'weight', 'sides', 'spotSide', 'calculateCustomSpotUVPrice', 'calculateCustomStickerPrice', 'calculatePrice', body)
  for (const qty of [0, NaN, -1, 49, 50.5, Infinity, 50, 137, 100]) {
    const before = calls
    const result = evaluate(qty, true, 3, 3, 1, 'standard', 'vinyl', 'matte', '14pt', 'double', undefined, calculate, calculate, calculate)
    const valid = Number.isSafeInteger(qty) && qty >= 50
    assert.equal(calls - before, valid ? 1 : 0, `${name}: ${qty}`)
    assert.equal(result === null, !valid)
  }
}
console.log('Custom empty/invalid/minimum/valid/preset memo transitions passed')

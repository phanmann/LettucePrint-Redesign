const fs=require('node:fs');const assert=require('node:assert/strict');
const s=fs.readFileSync('src/components/shop/QuantityDropdown.tsx','utf8');
assert.equal((s.match(/<input /g)||[]).length,1);assert(!s.includes('<select'));
for(const p of ['BusinessCardCalculator','PremiumBusinessCardCalculator','PricingCalculator','RollLabelCalculator','SpotUVCalculator','ProductOrderPage']) { const c=fs.readFileSync('src/components/shop/'+p+'.tsx','utf8'); assert(c.includes('onCustomChange='),p); assert(c.includes('onSelectCustom='),p); }
console.log('Numeric control and callback contracts passed');

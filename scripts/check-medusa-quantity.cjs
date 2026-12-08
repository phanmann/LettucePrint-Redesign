const fs = require('node:fs');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
for (const name of ['Pricing', 'SpotUV', 'BusinessCard', 'PremiumBusinessCard', 'RollLabel']) {
  const source = fs.readFileSync(`src/components/shop/${name}Calculator.tsx`, 'utf8');
  const lib = name === 'RollLabel' ? 'roll-label-pricing' : name === 'BusinessCard' ? 'business-card-pricing' : name === 'PremiumBusinessCard' ? 'premium-business-card-pricing' : 'pricing';
  const tiersSource = fs.readFileSync(`src/lib/${lib}.ts`, 'utf8').match(/export const QUANTITY_TIERS = (\[[^\]]+\])/)[1];
  const tiers = JSON.parse(tiersSource);
  const initial = Number(source.match(/\[quantity, setQuantity\] = useState<number>\((\d+)\)/)[1]);
  assert(tiers.includes(initial), `${name}: initial selection must exist`);
  const select = source.match(/<select aria-label="Quantity"[\s\S]*?<\/select>/)[0];
  assert(select.includes('QUANTITY_TIERS.map'));
  assert(!/price|totalCents|totalFmt|save/.test(select));
  const rendered = [];
  const React = {createElement: (type, props, ...children) => {const el={type,props,children}; rendered.push(el); return el;}};
  vm.runInNewContext(ts.transpileModule(`const element = (${select});`, {compilerOptions:{jsx:ts.JsxEmit.React}}).outputText, {React, QUANTITY_TIERS:tiers, quantity:initial, setQuantity:q=>assert(tiers.includes(q))});
  const options = rendered.filter(el=>el.type==='option');
  assert.equal(options.length, tiers.length);
  const control=rendered.find(el=>el.type==='select');
  for(const q of tiers) control.props.onChange({target:{value:String(q)}});
  assert.equal(control.props.value, initial);
  assert(source.includes('if (medusaPreviewEnabled) return []'));
  assert(source.includes('if (medusaPreviewEnabled) return null'));
  assert(source.includes('if (medusaPreviewEnabled) return\n'));
  assert(source.includes('<QuantityDropdown'));
  console.log(`${name}: rendered ${options.length} price-free presets; initial ${initial}; all selections passed`);
}

// Compares the reference data with the numbers printed in the specification (rounded there to 3 decimals).
import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync(new URL('./golden/manifest.json', import.meta.url), 'utf8'));
const of = id => m.cases.find(c => c.id === id).metrics;
const S = {
  'spec-standard': [[10.692, 13.986, 1.507], [11.049, 13.857, -0.660], 2.200, 20.301, 9.750],
  'spec-G0': [[10.183, 14.464, 0.583], [10.216, 14.563, -3.214], 3.798, 22.078, 10.332],
  'spec-X100': [[10.775, 14.123, 1.263], [11.227, 14.257, -1.584], 2.886, 21.235, 9.464],
  'spec-0.9L': [[11.287, 16.455, -1.336], [12.068, 16.912, -6.652], 5.393, 26.478, 10.459],
  'spec-2.5L': [[12.801, 21.391, 1.162], [13.611, 19.506, -21.866], 23.120, 40.826, 28.398],
  'spec-supine': [[10.692, 13.986, 1.507], [11.654, 12.722, 1.427], 1.590, 18.731, 10.474],
  'spec-side': [[10.692, 13.986, 1.507], [13.519, 13.048, 1.243], 2.990, 20.194, 11.220],
};
// The specification allows 0.02 cm at rest and 0.05 cm in motion. A last-digit difference is listed but is not a failure.
let n = 0, bad = 0, last = 0;
const eq = (what, got, want, digits = 3) => {
  n++;
  const d = Math.abs(got - want);
  if (d <= 0.5 * 10 ** -digits + 2e-6) return;
  const ng = d > 0.002;
  ng ? bad++ : last++;
  console.log(`${ng ? 'NG' : 'last digit'} ${what}: ${got} / specification ${want}`);
};
for (const id in S) {
  const g = of(id), [a, b, move, notch, fold] = S[id];
  a.forEach((v, i) => eq(id + ' weightless ' + 'xyz'[i], g.tip0[i], v));
  b.forEach((v, i) => eq(id + ' gravity ' + 'xyz'[i], g.tip1[i], v));
  eq(id + ' move', g.move, move); eq(id + ' notch', g.notch, notch); eq(id + ' fold', g.fold, fold);
}
[8.463, 14.631, 2.140].forEach((v, i) => eq('spec-side upper ' + 'xyz'[i], of('spec-side').tip1b[i], v));
[0.989, 0.755, 1.479, 3.223].forEach((v, i) => eq('walk ' + i, of('spec-walk').swing[i], v));
[2.512, 1.900, 7.433, 11.845].forEach((v, i) => eq('run ' + i, of('spec-run').swing[i], v));
const s = of('spec-standard');
eq('hc', s.hc, 5.4156, 4); eq('body BMI', s.bmiBody, 25.021); eq('damping', of('spec-run').damping, 14.506);
[8.041, 9.186, 0.009].forEach((v, i) => eq('b0 ' + i, s.b0[i], v));
[0.3610, 0.9292, 0.0788].forEach((v, i) => eq('bn ' + i, s.bn[i], v, 4));
console.log(`${n} numbers compared with the specification: ${n - bad - last} equal, ${last} differ in the last digit, ${bad} do not match`);
process.exit(bad ? 1 : 0);

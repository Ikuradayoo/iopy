// Writes the saved data of the removed "大きくなる経過" to archive/growth-data.json: node archive/extract-growth.mjs
// Two series (healthy strands first, half-weak strands second) of 8 stages, and the points of every stage
// (16-bit numbers in base64, 400 steps per cm: weightless then gravity, 1651 points x 3 for each stage).
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('original/index.html', import.meta.url), 'utf8');
const line = html.split('\n').find(l => l.includes('const STS=')), code = line.slice(line.indexOf('const STS='));
const data = vm.runInNewContext(code + '\n;({ stages: STS, points: POS });', {});
fs.writeFileSync(new URL('growth-data.json', import.meta.url), JSON.stringify(data));
console.log('stages:', data.stages.map(s => s.length).join(' + '), '| points:', data.points.map(p => (p.length / 1000).toFixed(0) + ' KB').join(' + '));

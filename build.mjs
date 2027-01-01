// Puts the parts together into single HTML files that open by double click: node build.mjs
//   docs/index.html     the public page (GitHub Pages): the calculation runs in Rust (WebAssembly)
//   docs/js/index.html  the same page with the JS engine only
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
// the modules share one scope in the page, so their import lines and the word "export" are dropped
const part = p => read(p).replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const safe = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
// name of the tool, author and addresses: change them only in site.json. The licence names the original on purpose and does
// not follow site.json, because a modified version has to keep that notice.
const site = JSON.parse(read('site.json')), NAME = '胸部の形と重力のモデル';
const fill = s => s.replaceAll('@@NAME@@', site.name).replaceAll('@@OWNER@@', site.owner || '（公開時に入れる）').replaceAll('@@URL@@', site.repository || '（公開時に入れる）').replaceAll('@@SUBTITLE@@', site.subtitle).replaceAll('@@PAGES@@', site.pages || '（公開時に入れる）');
for (const f of ['README.md', 'LICENSE.md', 'SPEC.md']) fs.writeFileSync(new URL(f, import.meta.url), fill(read('templates/' + f)));
// change: other limits for single inputs, e.g. {"f":{"min":150}}
const mini = (p, change = {}) => { const o = JSON.parse(read(p)); for (const i of o.items ?? []) Object.assign(i, change[i.id]); return JSON.stringify(o); };
const WASM = 'engine-rust/target/wasm32-unknown-unknown/release/chest_engine.wasm';

const common = ['grid', 'trunk', 'measure', 'gait', 'motion', 'knobs'].map(f => part(`common/${f}.js`)).join('');
const rust = () => part('engine-rust/bridge.js') +
  `try{globalThis.RUST=createRust(Uint8Array.from(atob('${fs.readFileSync(new URL(WASM, import.meta.url)).toString('base64')}'),c=>c.charCodeAt(0)));}catch(e){/* an old browser: the JS engine runs instead */}\n`;

function page(name, extra, more = { common: '', ui: '', panel: '', params: {}, adult: '成人の体型を対象にした、' }) {
  const scripts = [
    `<script type="application/json" id="params">${safe(mini('params.json', more.params))}</script>`,
    `<script type="application/json" id="presets">${safe(mini('presets.json'))}</script>`,
    `<script id="common">\n${safe(common + more.common)}</script>`,
    `<script type="text/plain" id="engine">\n${safe(part('engine-js/engine.js') + extra + part('common/worker.js'))}</script>`,
    `<script>\nconst ENGINE=${JSON.stringify(name)};\n${safe(['draw', 'webgl', 'main', 'glb', 'api', 'chat'].map(f => read(`ui/${f}.js`)).join('') + more.ui)}</script>`,
  ].join('\n');
  // functions as replacements, so "$" in the code has no special meaning
  return read('ui/index.html').replace('/*STYLE*/', () => read('ui/style.css').trim()).replace('<!--MORE-->', () => more.panel).replace('<!--ADULT-->', () => more.adult).replace('<!--SCRIPTS-->', () => scripts).replace('<!--SOURCE-->', () => (site.repository ? `　<a href="${site.repository}" style="color:var(--text-accent);display:inline-block;min-height:44px;line-height:44px">ソースコードとライセンス</a>` : '')).replaceAll(NAME, site.name)
    .replace('<!--TITLE-->', () => (site.subtitle ? '｜' + site.subtitle : '')).replace('<!--SUB-->', () => (site.subtitle ? `<span style="font-size:15px;font-weight:400">${site.subtitle}</span> ` : ''));
}

const out = [['docs/js/', 'JS版', '']];
if (fs.existsSync(new URL(WASM, import.meta.url))) out.push(['docs/', 'Rust版', rust()]);
else console.log('no WebAssembly file, so only the JS version is built (cd engine-rust && cargo build --release)');
for (const [dir, name, extra] of out) {
  const d = new URL(dir, import.meta.url), html = page(name, extra);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(new URL('index.html', d), html);
  fs.writeFileSync(new URL('references.html', d), read('ui/references.html').replaceAll(NAME, site.name));
  console.log(name, 'index.html', (Buffer.byteLength(html) / 1000).toFixed(1) + ' KB, with references.html', ((Buffer.byteLength(html) + fs.statSync(new URL('references.html', d)).size) / 1000).toFixed(1) + ' KB');
}

// Unfinished parts live in experimental/, which is not in the repository. Pages with them are only for trying out.
if (fs.existsSync(new URL('experimental/fit-core.js', import.meta.url))) {
  const more = { common: part('experimental/fit-core.js'), ui: read('experimental/fit-page.js'), panel: read('experimental/fit-panel.html'), params: JSON.parse(read('experimental/params.json')), adult: '' }, d = new URL('experimental/out/', import.meta.url);
  fs.mkdirSync(d, { recursive: true });
  for (const [dir, name, extra] of out) fs.writeFileSync(new URL(dir === 'docs/' ? 'rust.html' : 'js.html', d), page(name, extra, more));
  console.log('pages with unfinished parts: experimental/out/');
}

// Does the same things in the original page and in the built pages, in a real Chrome without a window, and compares
// the picture, the numbers and the texts after every step.   node build.mjs && node tests/compare-pages.mjs [file.html for pictures that differ much]   (CHROME=path of another browser)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const press = t => `[...document.querySelectorAll('button')].find(b=>b.textContent==${JSON.stringify(t)}).click()`;
const slide = (i, v) => `$('${i}').value=${v};$('${i}').oninput()`;
const type = (i, v) => `$('${i}o').click();$('ni').value='${v}';$('nk').click()`;
// drags on the picture, with the hand on the body (model) or on the view
const pull = (moves, body = true) => `{const c=$('c');let x=200,y=200;${body ? "$('mdM').click();" : ''}c.onpointerdown({clientX:x,clientY:y,pointerId:1});for(const [a,b] of ${JSON.stringify(moves)})c.onpointermove({clientX:x+=a,clientY:y+=b});c.onpointerup();}`;
const knob = (i, v) => `$('kb_${i}').value=${v};$('kb_${i}').oninput()`;
const SETS = {
  look: [['標準', ''], ['透視', `$('sl').click();$('sg').click()`], ['透視・後ろ下', press('下')], ['無重力', `$('sl').click();$('g0').click()`], ['横から拡大', press('横') + `;${slide('z', 2)}`], ['線と輪郭なし', `$('gh').click();$('mh').click();$('g1').click()`], ['標準に戻す', `$('rs').click()`]],
  presetA: ['平均', '下がり気味', '小さめで平たい', '上向き', '大きめで内寄り', '皿型', 'おわん型'].map(n => [n, press(n)]),
  presetB: ['半球型', '円錐型', '三角型', '釣鐘型', '離れ型', '下垂型'].map(n => [n, press(n)]).concat([['GLBに保存して標準へ', `window.saved=glbBuild();$('rs').click()`], ['GLBから戻す', `glbRestore(glbRead(saved.buffer))`]]),
  pose: [['横向き', press('横向き')], ['横向き・正面', press('正面')], ['仰向け', press('仰向け')], ['前かがみ', press('前かがみ')], ['猫背', press('猫背')]],
  walk: [['歩く・伸び', `$('g2').click()`], ['歩く・力', `$('x1').click()`], ['歩く・皮膚', `$('x2').click()`], ['終える', `$('xx').click()`], ['弱り50%', slide('E', 50)], ['力の大きい所', `$('k1').click()`], ['皮膚の伸び40%', slide('E', 0) + ';' + slide('O', 40)]],
  // new in these pages, so the JS version takes the place of the original; the third entry must be true
  knobs: [['形を選ぶ', press('離れ型'), `PICK=='離れ型'`], ['大きさ +60', knob('size', 60), `Math.abs(ml()-350*3**.6)<.01&&$('kv_size').textContent=='大きい 60'`], ['開き具合 −100', knob('spread', -100), `val('d')==15&&val('C')==-5&&val('W')==.5`], ['猫背にしてもつまみは残る', press('猫背'), `KN.spread==-1&&BASE.m==25`],
    ['保存して標準へ', `window.saved=glbBuild();window.was=JSON.stringify([raw(),KN,PICK]);$('rs').click()`, `PICK=='平均'&&!Object.keys(KN).length&&JSON.stringify(raw())!=JSON.parse(JSON.stringify(was))[0]`], ['読み込むと同じ状態', `glbRestore(glbRead(saved.buffer))`, `JSON.stringify([raw(),KN,PICK])==was`],
    ['柔らかくしてから別の形', knob('soft', 100), `val('J')<.7`], ['皮膚の硬さも戻る', press('平均'), `val('J')==1&&val('e')==1.05&&val('d')==16`], ['離れ型に戻す', `glbRestore(glbRead(saved.buffer))`, `JSON.stringify([raw(),KN,PICK])==was`],
    ['緑の範囲', press('正面'), `(()=>{const c=$('c'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]+25&&d[i+1]>d[i+2]+10)n++;return n})()>50`], ['緑の範囲を消す', `$('arc').click()`, `(()=>{const c=$('c'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]+25&&d[i+1]>d[i+2]+10)n++;return n})()==0`], ['緑の範囲を戻す', `$('arc').click()`, `(()=>{const c=$('c'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>d[i]+25&&d[i+1]>d[i+2]+10)n++;return n})()>50`],
    ['詳細を変えると今の形が出発点', slide('S', 20), `PICK===null&&!Object.keys(KN).length&&BASE.S==20&&Math.abs(ml()-350*3**.6)<.01`], ['つまみを動かして戻す', knob('lift', 100) + ';' + `$('k00').click()`, `val('S')==20&&!Object.keys(KN).length`]],
  model: [['標準', ''], ['正面', press('正面')],
    ['モデルを横へ倒す', pull([[-60, 0], [-60, 0]]), `val('q')==60&&val('p')==0&&Math.abs(ph-Math.PI/3)<1e-9&&yaw==0`], ['横から見て前へ倒す', press('横') + ';' + pull([[30, 0]]), `val('p')==15&&val('q')==60`], ['起こすと止まる', pull([[-29, 0]]) + ';' + press('正面') + ';' + pull([[118, 0]]), `val('p')==0&&val('q')==0`], ['視点に戻す', `$('mdV').click();` + pull([[20, 0]], false), `val('q')==0&&Math.abs(yaw-.2)<1e-9`]],
  input: [['数値入力 体積820 mL', type('v', '８２０')], ['数値入力 張り−12.5%', type('S', '−12.5')], ['体積2 L（半径は自動）', slide('v', 26)], ['散らばった乳腺の透視', slide('X', 60) + `;$('sg').click()`], ['走る・減衰0.5', `$('H').value=.5;$('H').oninput();$('g3').click()`]],
};
// The new pages draw without WebGL here (?draw=2d), as the original does; tests/check-webgl.mjs compares the two ways.
// what is compared; pixels are read from the canvas. Left out: whether 標準に戻す is active. The corner with
// the gravity arrow is left out too: the new pages draw it in space. The original showed four inputs as
// changed from the start, because their standard values were between two slider steps; the new pages have the real values.
const STATE = `(()=>{const c=$('c'),t={};for(const e of document.querySelectorAll('b[id],span[id$=o],#ms,#sn,#kn,#xm,#xh'))t[e.id]=e.textContent;document.querySelectorAll('input[type=range]').forEach(e=>{if(e.id!='gt')t['='+e.id]=e.value+(e.disabled?' off':'');});;
const J=b=>{const n=new DataView(b.buffer).getUint32(12,true);return b.slice(20+n);},g=glbBuild();t.glb=g?[...new Uint8Array(J(g))].reduce((h,v)=>Math.imul(h^v,16777619)>>>0,2166136261)+' '+g.length*0+'':'none';
return{t,w:c.width,h:c.height,d:c.getContext('2d').getImageData(0,0,c.width,c.height).data};})()`;
const READY = `(SDONE&&!/計算中/.test($('ms').textContent)&&(!EX||(EX.dy?EX.dy.ok:EX.ok)))?1:0`;

const harness = (steps, own) => `(async()=>{
 const pages={original:'/archive/original/index.html',js:'/docs/js/index.html?draw=2d',rust:'/docs/index.html?draw=2d'},f={},out=[];${own ? 'delete pages.original;' : ''}
 await Promise.all(Object.keys(pages).map(k=>new Promise(r=>{const e=f[k]=document.createElement('iframe');e.style.cssText='width:420px;height:900px;border:0';e.onload=r;e.src=pages[k];document.body.append(e);})));
 const ev=(k,s)=>f[k].contentWindow.eval(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 for(const k in f)if(k!='original')ev(k,"$('gh').checked=true"); // on in the original, off at first in the new pages
 // Chrome moves a canvas that is read often from the graphics card to the processor, which changes the edges a little: start there
 for(const k in f)ev(k,"$('c').getContext('2d',{willReadFrequently:true})");
 // the first calculation must be finished, because the original ignores a click on 歩く before that
 await Promise.all(Object.keys(f).map(async k=>{while(!ev(k,'SDONE'))await wait(50);}));
 for(const [name,code,check] of ${JSON.stringify(steps)}){
  await Promise.all(Object.keys(f).map(async k=>{if(code)ev(k,code);await wait(230);const t=performance.now();while(!ev(k,${JSON.stringify(READY)})){if(performance.now()-t>60000)throw new Error(name+' / '+k+': not finished: '+ev(k,"$('ms').textContent"));await wait(30);}await wait(60);}));
  const s=Object.fromEntries(Object.keys(f).map(k=>[k,ev(k,${JSON.stringify(STATE)})])),o=s.original||s.js;for(const k of Object.keys(f))if(check&&!ev(k,check))out.push({name,page:k,text:['not as expected: '+check],px:0,big:0,drawn:0,n:0});
  for(const k of ['js','rust']){if(s[k]===o)continue;const q=s[k],text=Object.keys(o.t).filter(i=>o.t[i]!==q.t[i]&&!(k=='rust'&&i=='glb')).map(i=>i+': '+o.t[i]+' -> '+q.t[i]);let px=-1,big=0;if(q.w==o.w&&q.h==o.h){px=0;const dpr=devicePixelRatio;for(let i=0;i<o.d.length;i+=4){const n=i/4,cx=n%o.w;if(cx>o.w-108*dpr&&(n-cx)/o.w<84*dpr)continue;const m=Math.max(Math.abs(o.d[i]-q.d[i]),Math.abs(o.d[i+1]-q.d[i+1]),Math.abs(o.d[i+2]-q.d[i+2]),Math.abs(o.d[i+3]-q.d[i+3]));if(m){px++;big=Math.max(big,m);}}}
   let drawn=0;for(let i=3;i<o.d.length;i+=4)if(o.d[i])drawn++;
   const pics=px>drawn*.05?[s.original?'original':'js',k].map(n=>f[n].contentWindow.document.getElementById('c').toDataURL()):null;out.push({name,page:k,text,px,big,drawn,pics,n:Object.keys(o.t).length});}
 }
 return JSON.stringify(out);})()`;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json' };
/** Starts a small server for the repository and a Chrome without a window, calls use({ site, open, run }) and stops both. */
async function withChrome(use) {
  const server = http.createServer((q, r) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (q.url === '/') { r.setHeader('content-type', MIME['.html']); r.end('<!DOCTYPE html><body></body>'); return; }
    if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.statusCode = 404; r.end(); return; }
    r.setHeader('content-type', MIME[path.extname(p)] ?? 'application/octet-stream'); fs.createReadStream(p).pipe(r);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}/`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-pages-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--force-prefers-reduced-motion', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const url = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('Chrome did not start')), 15000); });
    const ws = new WebSocket(url), waits = new Map(); let id = 0;
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = e => { const m = JSON.parse(e.data); waits.get(m.id)?.(m); waits.delete(m.id); };
    const ask = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; waits.set(n, m => (m.error ? no(new Error(method + ': ' + m.error.message)) : ok(m.result))); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
    // opens an address and returns the value of a script in it
    const run = async (address, expression) => {
      const { targetId } = await ask('Target.createTarget', { url: address, newWindow: true, width: 1400, height: 1000 }), { sessionId } = await ask('Target.attachToTarget', { targetId, flatten: true });
      for (let i = 0; i < 50; i++) { const r = await ask('Runtime.evaluate', { expression: `location.href===${JSON.stringify(address)}&&document.readyState==='complete'`, returnByValue: true }, sessionId); if (r.result.value) break; await new Promise(r => setTimeout(r, 100)); }
      const r = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const v = await use({ site, run });
    await ask('Browser.close').catch(() => {});
    return v;
  } finally { chrome.kill(); server.close(); await new Promise(r => setTimeout(r, 500)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
}
export const withPage = (page, script) => withChrome(({ site, run }) => run(site + page, script));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = performance.now();
  const all = (await withChrome(({ site, run }) => Promise.all(Object.entries(SETS).map(async ([set, steps]) => JSON.parse(await run(site, harness(steps, ['knobs', 'model'].includes(set)))))))).flat();
  for (const k of ['js', 'rust']) {
    const l = all.filter(r => r.page === k), bad = l.filter(r => r.text.length || r.px);
    console.log(`${k}: ${l.length} steps, ${l.length - bad.length} with the same picture and the same texts and values`);
    bad.forEach(r => console.log('  ', r.name, r.px < 0 ? 'the pictures have different sizes' : `${r.px} of ${r.drawn} pixels differ (by up to ${r.big} of 255)`, r.text.slice(0, 6).join(' | ')));
  }
  console.log(((performance.now() - t0) / 1000).toFixed(0) + ' s');
  // the Rust version may differ in a few pixels, but not in a text and not in a large part of the picture
  const large = all.filter(r => r.pics); large.forEach((r, i) => console.log('LARGE DIFFERENCE', r.page, r.name, r.px, 'pixels'));
  if (process.argv[2] && large.length) { fs.writeFileSync(process.argv[2], '<body style="font:14px sans-serif">' + large.map(r => `<p>${r.page} ${r.name}<br>${r.pics.map(p => `<img src="${p}" style="border:1px solid #ccc">`).join(' ')}</p>`).join('')); console.log('pictures:', process.argv[2]); }
  process.exit(large.length || all.some(r => r.text.length || (r.page === 'js' && r.px)) ? 1 : 0);
}

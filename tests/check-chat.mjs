// The chat with a local model, against a pretended server that gives fixed answers in both formats: node tests/check-chat.mjs
import http from 'node:http';
import { withPage } from './compare-pages.mjs';
const seen = [];
const call = (name, args, text = '') => ({ text, calls: [[name, args]] });
// answers by the last words of the person
const PLAN = {
  'make it larger': [call('turn_knobs', { size: 0.3, soft: 0.25 }), { text: '<think>hidden</think>大きくしました' }],
  'wrong things': [call('set_items', { items: [{ id: 'zz', value: 1 }] }), call('nothing', {}), { calls: [['turn_knobs', '{broken']] }, call('set_items', { items: [{ id: 'd', value: 18 }] }), { text: '直しました' }],
  'two at once': [{ calls: [['choose_preset', { name: '離れ型' }], ['walk_or_run', { kind: 'walk' }]] }, { text: '歩きました' }],
  'look at it': [call('look', { direction: '横' }), { text: '見ました' }], 'never ends': Array(40).fill(call('get_state', {})), 'empty': [{ text: '' }], 'fails': [{ status: 500 }],
};
const server = http.createServer((q, r) => {
  r.setHeader('access-control-allow-origin', q.headers.origin ?? '*'); r.setHeader('access-control-allow-headers', 'content-type');
  if (q.method === 'OPTIONS') { r.statusCode = 204; r.end(); return; }
  const send = (o, c = 200) => { r.statusCode = c; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(o)); };
  if (q.url === '/api/tags') return send({ models: [{ name: 'pretend:1b' }, { name: 'embed-x' }] });
  if (q.url === '/v1/models') return send({ data: [{ id: 'pretend' }] });
  let b = ''; q.on('data', d => { b += d; }); q.on('end', () => {
    const o = JSON.parse(b), openai = q.url === '/v1/chat/completions', i = o.messages.findLastIndex(m => m.ask || (m.role === 'user' && typeof m.content === 'string' && m.content in PLAN)), key = o.messages[i].content, step = o.messages.slice(i).filter(m => m.role === 'assistant').length;
    seen.push({ openai, key, step, o });
    if (key === 'slow') return setTimeout(() => send({}), 5000);
    const a = (PLAN[key] ?? [{ text: 'はい' }])[step] ?? { text: 'end' }; if (a.status) return send({ error: 'broken model' }, a.status);
    const tool_calls = a.calls?.map(([name, args], k) => ({ ...(openai ? { id: `c${step}_${k}`, type: 'function' } : {}), function: { name, arguments: openai || typeof args === 'string' ? (typeof args === 'string' ? args : JSON.stringify(args)) : args } }));
    const message = { role: 'assistant', content: a.text ?? '', ...(tool_calls ? { tool_calls } : {}) };
    send(openai ? { choices: [{ message }] } : { message });
  });
});
PLAN.slow = [];
await new Promise(r => server.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${server.address().port}`;
const T = `(async()=>{const out=[],ok=(n,x)=>out.push([n,!!x]),L=()=>$('aiL').textContent;for(let i=0;i<300&&!SDONE;i++)await new Promise(r=>setTimeout(r,50));
for(const [k,u] of [['ollama','${at}'],['other','${at}/v1']]){const n=k+': ';$('rs').onclick();await new Promise(r=>waiting.push(r));$('aiN').click();$('aiD').value=k=='ollama'?'deep':'knobs';CHAT.pick(k);$('aiU').value=u;
await CHAT.send('x');ok(n+'asks to connect first',/つなぐ/.test(L()));await CHAT.link();ok(n+'models listed without embeddings',$('aiM').options.length==1);$('aiN').click();
await CHAT.send('make it larger');ok(n+'knobs turned, thoughts hidden',KN.size==.3&&KN.soft==.25&&/大きくしました/.test(L())&&!/hidden/.test(L())&&/つまみ: 大きさ 0.3/.test(L()));
await CHAT.send('wrong things');ok(n+'mistakes of the model are told to it, then it succeeds',raw().d==18&&/この項目はありません/.test(L())&&/直しました/.test(L()));
await CHAT.send('two at once');ok(n+'two calls in one answer',PICK=='離れ型'&&!EX&&/歩きました/.test(L()));
await CHAT.send('look at it');ok(n+'no pictures unless allowed',CHAT.log().every(m=>!m.images&&!Array.isArray(m.content)));$('aiV').checked=true;await CHAT.send('look at it');ok(n+'picture is passed on',CHAT.log().some(m=>m.images?m.images[0].length>1000&&!m.images[0].startsWith('data'):Array.isArray(m.content)&&m.content[1].image_url.url.startsWith('data:image/png')));$('aiV').checked=false;
await CHAT.send('never ends');ok(n+'stops a model that never ends',/手順が長くなった/.test(L()));await CHAT.send('empty');ok(n+'empty answer is explained',/空でした/.test(L()));
await CHAT.send('fails');ok(n+'server error is shown and forgotten',/broken model/.test(L())&&!CHAT.log().some(m=>m.content=='fails'));
const s=CHAT.send('slow');setTimeout(()=>$('aiS').click(),300);const t=performance.now();await s;ok(n+'stop button',performance.now()-t<2000&&/止めました/.test(L())&&$('aiS').textContent=='送る');
for(let i=0;i<30;i++)await CHAT.send('hello');ok(n+'long talk is cut at a question',CHAT.log().length<=41&&CHAT.log()[0].role=='user'&&CHAT.log()[0].ask);}
$('aiU').value='http://127.0.0.1:9';$('aiL').replaceChildren();await CHAT.link();ok('no server: reason is shown',/つながりません/.test($('aiI').textContent));
const x=document.createElement('b');$('aiL').replaceChildren();$('aiD').value='deep';CHAT.pick('ollama');$('aiU').value='${at}';await CHAT.link();await CHAT.send('<img src=x onerror=alert(1)>');ok('text is never read as HTML',!$('aiL').querySelector('img'));
return JSON.stringify(out);})()`;
const r = JSON.parse(await withPage('docs/index.html', T)); server.close();
const tool = seen.filter(s => s.step > 0), pairs = tool.every(s => s.o.messages.every((m, i, a) => m.role !== 'tool' || (s.openai ? a.slice(0, i).some(p => p.tool_calls?.some(c => c.id === m.tool_call_id)) : m.tool_name)));
r.push(['every tool answer belongs to a call', pairs], ['first message is the instruction, tools are sent', seen.every(s => s.o.messages[0].role === 'system' && s.o.tools.length >= 5)], ['detailed inputs: no knobs offered, present values told', seen.filter(s => !s.openai).every(s => !s.o.tools.some(t => t.function.name === 'turn_knobs') && /S 靭帯の張り 40 /.test(s.o.messages[0].content))], ['simple knobs on request', seen.filter(s => s.openai).every(s => s.o.tools.some(t => t.function.name === 'turn_knobs'))], ['enough context is asked for', seen.filter(s => !s.openai).every(s => s.o.options.num_ctx === 16384)]);
r.filter(x => !x[1]).forEach(x => console.log('FAILED', x[0])); console.log(r.filter(x => x[1]).length + ' of ' + r.length + ' checks passed'); process.exit(r.some(x => !x[1]) ? 1 : 0);

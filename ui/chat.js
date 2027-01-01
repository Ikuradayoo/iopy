// Chat with a language model that runs on this computer (Ollama, LM Studio or another server with the OpenAI format).
// The model changes the shape through the same functions as window.chestModel. Nothing is sent anywhere but to the address below.
const CHAT=(()=>{
const KIND={ollama:'http://localhost:11434',lmstudio:'http://localhost:1234/v1',other:''},GROUPS=Object.values(PARAMS.groups),names=PRESETS.groups.flatMap(g=>g.items.map(p=>p.name));
const el=(t,s,x)=>{const e=document.createElement(t);e.style.cssText=s;e.textContent=x;return e;};
let log=[],stopper=null,kind='ollama';
const say=(who,text)=>{const d=el('div',`margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere;${who=='you'?'background:var(--bg-accent);border-radius:8px;padding:6px 10px;margin-left:15%':who=='do'?'font-size:13px;color:var(--text-secondary)':who=='bad'?'color:#D85A30;font-size:13px':''}`,text);$('aiL').append(d);$('aiL').scrollTop=1e9;return d;};
// what the main inputs do, in the words people use, and how far one step "a little" goes
const DO={v:'大きさ。「もう少し大きく」は今の1.3倍、小さくは0.77倍。付け根の半径は自動で連動する',r:'付け根の半径。増やすと広く平たく、減らすと狭く突き出る。0.5ずつ',u:'付け根の縦横比。増やすと縦長。0.1ずつ',d:'付け根の間隔。左右を離すには増やす。1増やすと先端の間隔が約1.4cm広がる',I:'胸全体の高さ。増やすと下へ。1ずつ',
S:'靭帯の張り。上向き・ハリは増やす、下げるときは減らす。10ずつ(10で先端が約0.6cm動く)',G:'靭帯の強さ。増やすと支えが強く、減らすと垂れる。0.3ずつ',x:'皮膚の伸び。増やすと垂れる。10ずつ',e:'全体の硬さ。柔らかくは今の0.8倍、しっかりは1.25倍',J:'皮膚の硬さ。柔らかくは今の0.85倍、しっかりは1.2倍',
B:'乳腺の上下。上をふっくらは増やす。8ずつ',U:'靭帯の上と下。上をふっくらは減らす。0.5ずつ',A:'乳腺の量。とがらせるときは、まずこれを増やす(突出が増える)。丸くは減らす。8ずつ',K:'乳腺の硬さ。とがらせるときはAと一緒に増やす。2ずつ',T:'靭帯の付け根と先端。これだけを減らすと突出が減るので、ふつうは変えない',C:'乳腺の左右。外向きは増やす、内寄りは減らす。7ずつ',W:'靭帯の外と内。外向きは増やす。0.4ずつ',P:'乳頭の高さ。増やすと下へ。5ずつ',
b:'体型(BMI)',f:'身長',k:'胸壁の傾き',m:'猫背。増やすと丸まる'};
const deep=()=>$('aiD').value=='deep',RULES=`- 長さなどの数値を目標にするときは、一度動かして変わった量を見て、比例で必要な量を計算し、次で一気に近づけます。少しずつ刻みません。目標との差が2%以内なら終わりです。
- 変えると、ツールが前と後の値を「前 → 後」で返します。狙いの向きに変わっていたら、そこで終わって報告します。同じ変更を重ねてはいけません。向きが違っていたときだけ直します。
- 報告には、ツールが返した数値だけを使います。errors が返ったら、理由を読んで直します。
- 計算上の模型なので、診断や治療の助言はしません。`;
const SYSTEM=()=>`あなたは「胸部の形と重力のモデル」という計算模型を調整する助手です。利用者の希望に合わせてツールで形を変え、結果の数値を見て、短い日本語で報告します。
進め方:
${deep()?`- ふつうは今の形から set_items で変えます。choose_preset は、プリセットの名前や形の系統を言われたときだけ使います(それまでの調整が消えるため)。
- 1つの希望に対して、関係する項目を1〜4個選び、1回の set_items にまとめて渡します。valueは変えた後の値です。下の「はじめの値」から計算します。
- 動かす量は言葉に合わせます。程度の指定がない、または「もう少し」なら下に書いた1回分、「かなり」なら2〜3回分です。
- 頼まれていない性質(高さ、垂れ方、とがり方など)の項目には触りません。大きさだけの希望なら、変えるのは v だけです。
- 下にない項目は list_items で調べてから使います。
${RULES}
よく使う項目(記号 名前 はじめの値 範囲 働き。はじめの値は、この頼みを受けた時点のもの):
${(v=>Object.entries(DO).map(([i,t])=>{const p=PARAMS.items.find(p=>p.id==i);return`${i} ${p.label} ${r2(v[i])} (${p.min}〜${p.max}) ${t}`;}).join('\n'))(raw())}`:`- 形の系統が指定されたらプリセットを選び、そこからつまみで合わせます。つまみで足りないときだけ list_items で項目を調べ、set_items で変えます。
- 動かす量は言葉に合わせます。程度の指定がない、または「もう少し」なら今の位置から0.25だけ、「かなり」なら0.6だけ動かします。1と-1は極端な形なので、「限界まで」「一番」と言われたときだけ使います。
${RULES}
つまみ(-1〜1、0が中央): ${KNOBS.map(k=>`${k.id}=${k.label}(-は${k.left}、+は${k.right})`).join('、')}`}
プリセット: ${names.join('、')}`;
const num=d=>({type:'number',minimum:-1,maximum:1,description:d}),fn=(name,description,properties={},required=[])=>({type:'function',function:{name,description,parameters:{type:'object',properties,required}}});
const tools=see=>[
fn('choose_preset','プリセットの形を選ぶ。前の調整は消える。計算した結果を返す',{name:{type:'string',enum:names}},['name']),
...(deep()?[]:[fn('turn_knobs','つまみを指定の位置へ動かす。例: 今0で「もう少し大きく」なら size 0.25。1や-1は極端な形。書かなかったつまみは今のまま。計算した結果を返す',Object.fromEntries(KNOBS.map(k=>[k.id,num(`${k.label}。-1=${k.left}、1=${k.right}`)])))]),
fn('get_state','今のプリセット、変えてある項目、結果の数値を調べる'),
fn('list_items','細かい項目の記号、意味、今の値、範囲を調べる',{group:{type:'string',enum:GROUPS}},['group']),
fn('set_items','細かい項目をまとめて変える。valueは変えた後の値。計算した結果を返す',{items:{type:'array',items:{type:'object',properties:{id:{type:'string'},value:{type:'number'}},required:['id','value']}}},['items']),
fn('walk_or_run','歩く、または走るときの揺れを計算する',{kind:{type:'string',enum:['walk','run']}},['kind']),
...MORE.map(f=>f.tool()).filter(Boolean),
...(see?[fn('look','今の形を画像で見る',{direction:{type:'string',enum:['正面','斜め','横','後ろ','上','下']}},['direction'])]:[])];
const brief=r=>{if(!r||!r.ok)return r;const s=chestModel.state(),p=r.right;return{プリセット:s.preset||'なし',...(deep()?{標準から変えてある項目:Object.fromEntries(PARAMS.items.filter(q=>Math.abs(s.values[q.id]-q.default)>1e-6).map(q=>[q.id,r2(s.values[q.id])]))}:{つまみ:s.knobs}),片側の体積mL:Math.round(r.volume),胸壁からの突出cm:p.projection,先端の高さcm_付け根の中心が0で下がマイナス:r2(p.tip[2]-b0[2]),重力で先端が動いた距離cm:p.movedByGravity,...(r.tipDistance?{左右の先端の間隔cm:r.tipDistance}:{}),鎖骨の間から先端までcm:p.collarboneToTip,先端から下の溝までcm:p.tipToFold,...(p.dent>.5?{注意:'表面にへこみが出ています'}:{})};};
const r2=x=>+x.toFixed(2),label=i=>(PARAMS.items.find(p=>p.id==i)||{label:i}).label;
// result with the values before and after, so that the model sees what its change did
const changed=async f=>{const a=raw(),p=brief(chestModel.results()),q=brief(await f());if(!q||q.ok===false)return q;const b=raw(),o={};for(const k in q)o[k]=typeof q[k]=='number'&&p&&typeof p[k]=='number'&&p[k]!==q[k]?`${p[k]} → ${q[k]}`:q[k];return{結果:'変更しました',変えた項目:Object.fromEntries(ids.filter(i=>Math.abs(a[i]-b[i])>1e-6).map(i=>[i+' '+label(i),`${r2(a[i])} → ${r2(b[i])}`])),...o};};
// every tool: what is shown to the person, and the call
const RUN={
choose_preset:[a=>'プリセット: '+a.name,a=>changed(()=>chestModel.preset(a.name))],
turn_knobs:[a=>'つまみ: '+Object.entries(a).map(([i,z])=>(KNOBS.find(k=>k.id==i)||{label:i}).label+' '+z).join('、'),a=>changed(()=>chestModel.knobs(a))],
get_state:[()=>'今の状態を確認',async()=>brief(chestModel.results())],
list_items:[a=>'項目を調べる: '+a.group,async a=>{const g=Object.keys(PARAMS.groups).find(k=>PARAMS.groups[k]==a.group),v=raw();return g?PARAMS.items.filter(p=>p.group==g).map(p=>({id:p.id,name:p.name,now:r2(v[p.id]),min:p.min,max:p.max,unit:p.unit,...(DO[p.id]?{働き:DO[p.id]}:{}),...((p.note.match(/試算[^。]*。/)||[])[0]?{試算:p.note.match(/試算[^。]*。/)[0]}:{})})):{ok:false,errors:['groupは次から選んでください: '+GROUPS.join('、')]};}],
set_items:[a=>'細かい項目: '+list(a).map(([i,z])=>label(i)+' '+z).join('、'),async a=>{const l=list(a);return l.length?changed(()=>chestModel.set(Object.fromEntries(l))):{ok:false,errors:['itemsに {id, value} を入れてください']};}],
walk_or_run:[a=>a.kind=='run'?'走る計算':'歩く計算',async a=>{const r=await chestModel.move(a.kind);if(r.ok)chestModel.stop();return r;}],
look:[a=>'画像で確認: '+a.direction,async a=>({ok:true,image:await shot(a.direction)})]};
// other parts of the page can offer tools of their own: {name, tool(): definition or null, show(args), run(args)}
const MORE=[],add=f=>{MORE.push(f);RUN[f.name]=[f.show,f.run];};
const list=a=>Array.isArray(a.items)?a.items.filter(x=>x&&typeof x=='object').map(x=>[x.id,+x.value]):Object.entries(a.items&&typeof a.items=='object'?a.items:a).filter(([,z])=>typeof z=='number');
const shot=async d=>{const[yaw,pitch]={正面:[0,0],横:[90,0],後ろ:[180,0],上:[0,90],下:[0,-90]}[d]||[35,17],i=new Image();i.src=chestModel.picture({yaw,pitch});await i.decode();const c=document.createElement('canvas'),k=Math.min(1,512/Math.max(i.width,i.height));c.width=i.width*k;c.height=i.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/png');};
const base=()=>$('aiU').value.trim().replace(/\/+$/,''),call=async(path,body,signal)=>{let r;try{r=await fetch(base()+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal}:{signal});}catch(e){if(e.name=='AbortError')throw e;throw new Error(WHY());}
const t=await r.text();let j=null;try{j=JSON.parse(t);}catch(e){}if(!r.ok||!j)throw new Error(r.status==403?WHY():'AIのサーバーがエラーを返しました('+r.status+'): '+((j&&(j.error?.message||j.error))||t).toString().slice(0,300));return j;};
const WHY=()=>location.protocol=='file:'&&kind=='ollama'?'Ollamaは、ダブルクリックで開いたページからの接続を断ります。同じフォルダの「AIと会話するときはこれ.bat」からページを開いてください。':kind=='lmstudio'?'LM Studioにつながりません。Developer画面でサーバーを起動し、設定の「Enable CORS」をオンにしてください。':location.protocol=='https:'?'公開ページからこのPCのAIにつなぐには、AI側で接続の許可が要ります。ダウンロード版のほうが簡単です。':'つながりません。AIのサーバーが動いているか、アドレスが合っているかを確かめてください。';
// one question to the model; the two formats differ in the place of images, arguments and context length
const think=async(see,signal,rule)=>{const m=$('aiM').value;if(kind=='ollama'){const j=await call('/api/chat',{model:m,stream:false,think:false,options:{num_ctx:16384},tools:tools(see),messages:[{role:'system',content:rule},...log]},signal);return j.message||{};}
const j=await call('/chat/completions',{model:m,stream:false,tools:tools(see),messages:[{role:'system',content:rule},...log]},signal);return j.choices?.[0]?.message||{};};
const parse=a=>{if(a&&typeof a=='object')return a;try{const o=JSON.parse(a||'{}');return o&&typeof o=='object'?o:null;}catch(e){return null;}};
// long talks: the oldest turns are dropped, always up to a question of the person, so no answer of a tool stands alone
const trim=()=>{while(log.length>40){const i=log.findIndex((m,k)=>k>0&&m.ask);if(i<0)return;log=log.slice(i);}};
// one picture with one question, outside the talk
const see=async(text,url)=>{const m=$('aiM').value;if(!m)throw new Error('先に「AIと会話して調整」でAIにつなぎ、画像に対応したモデルを選んでください。');const s=AbortSignal.timeout(120000);if(kind=='ollama')return(await call('/api/chat',{model:m,stream:false,think:false,options:{num_ctx:8192,temperature:0},messages:[{role:'user',content:text,images:[url.split(',')[1]]}]},s)).message?.content||'';return(await call('/chat/completions',{model:m,stream:false,temperature:0,messages:[{role:'user',content:[{type:'text',text},{type:'image_url',image_url:{url}}]}]},s)).choices?.[0]?.message?.content||'';};
async function send(text){if(stopper||!text.trim())return;if(!$('aiM').value){say('bad','先に「つなぐ」を押して、モデルを選んでください。');return;}
say('you',text);log.push({role:'user',content:text,ask:1});trim();stopper=new AbortController();const{signal}=stopper,see=$('aiV').checked,rule=SYSTEM(),t0=performance.now(),w=say('do','考えています…'),tick=setInterval(()=>{w.textContent=`考えています… ${Math.round((performance.now()-t0)/1000)}秒`;},500);busy(true);
try{for(let n=0;;n++){const m=await think(see,signal,rule),calls=m.tool_calls||[],txt=(m.content||'').replace(/<think>[\s\S]*?(<\/think>|$)/g,'').trim();log.push({role:'assistant',content:m.content||'',...(calls.length?{tool_calls:calls}:{})});if(txt)$('aiL').insertBefore(say('ai',txt),w);if(!calls.length){if(!txt)$('aiL').insertBefore(say('do','(AIの返事が空でした。もう一度、短く頼んでみてください)'),w);break;}
const pics=[];for(const c of calls){const name=c.function?.name,a=parse(c.function?.arguments),f=RUN[name];let r;if(!f||name=='look'&&!see)r={ok:false,errors:['このツールはありません: '+name]};else if(!a)r={ok:false,errors:['引数がJSONとして読めませんでした']};else{$('aiL').insertBefore(say('do','→ '+f[0](a)),w);try{r=await f[1](a);}catch(e){r={ok:false,errors:[String(e.message||e)]};}if(r&&r.ok===false)$('aiL').insertBefore(say('do','　できませんでした: '+r.errors.join(' / ')),w);}
if(signal.aborted)throw new DOMException('','AbortError');if(r&&r.image){pics.push([r.image,a.direction]);r={ok:true};}log.push({role:'tool',content:JSON.stringify(r),...(kind=='ollama'?{tool_name:name}:{tool_call_id:c.id})});}
for(const[p,d]of pics){const t=`これがツール look の画像(${d}から見た今の形)です。灰色が胴体、紫が胸、緑が乳輪付近の範囲です。画像を見て、さっきの頼みを続けてください。`;log.push(kind=='ollama'?{role:'user',content:t,images:[p.split(',')[1]]}:{role:'user',content:[{type:'text',text:t},{type:'image_url',image_url:{url:p}}]});}
if(n>=11){say('do','手順が長くなったので、ここで止めました。続けるときは、もう一度頼んでください。');break;}}}
catch(e){say(e.name=='AbortError'?'do':'bad',e.name=='AbortError'?'止めました。':e.message);while(log.length&&!log[log.length-1].ask)log.pop();log.pop();}
finally{clearInterval(tick);w.remove();stopper=null;busy(false);}}
const busy=b=>{$('aiS').textContent=b?'止める':'送る';$('aiT').disabled=b;if(!b)$('aiT').focus({preventScroll:true});};
async function link(){$('aiI').textContent='つないでいます…';try{const j=await call(kind=='ollama'?'/api/tags':'/models',null,AbortSignal.timeout(8000)),l=(j.models||j.data||[]).map(m=>m.name||m.id).filter(n=>!/embed/i.test(n)),old=$('aiM').value||keep('model');$('aiM').replaceChildren(...l.map(n=>{const o=document.createElement('option');o.textContent=o.value=n;return o;}));if(l.includes(old))$('aiM').value=old;$('aiI').textContent=l.length?'つながりました。モデルを選んで、下に希望を書いてください。':'つながりましたが、モデルが入っていません。';keep('url',base());}catch(e){$('aiI').textContent=e.name=='AbortError'||e.name=='TimeoutError'?'返事がありません。AIのサーバーが動いているか確かめてください。':e.message;}}
// the chosen server and model are remembered in this browser only
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem('chestModel.'+kind+'.'+k);localStorage.setItem('chestModel.'+kind+'.'+k,v);}catch(e){}return null;};
const pick=k=>{kind=k;$('aiU').value=keep('url')||KIND[k];$('aiM').replaceChildren();log=[];$('aiI').textContent='「つなぐ」を押してください。';};
$('aiK').onchange=()=>pick($('aiK').value);$('aiC').onclick=link;$('aiM').onchange=()=>keep('model',$('aiM').value);
$('aiS').onclick=()=>{if(stopper){stopper.abort();return;}const t=$('aiT').value;$('aiT').value='';send(t);};$('aiT').onkeydown=e=>{if(e.key=='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('aiS').click();}};
$('aiN').onclick=()=>{if(stopper)stopper.abort();log=[];$('aiL').replaceChildren();};pick('ollama');
return{send,link,pick,see,add,fn,sees:()=>$('aiV').checked,log:()=>log};})();

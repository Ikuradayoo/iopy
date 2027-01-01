// Functions for an AI that operates this page, or for the console of the browser: window.chestModel. Nothing here sends data anywhere.
globalThis.chestModel=(()=>{
const info=new Map(PARAMS.items.map(p=>[p.id,p])),names=()=>PRESETS.groups.flatMap(g=>g.items.map(p=>p.name)),r2=x=>+x.toFixed(2);
const wait=()=>new Promise(f=>{waiting.push(f);}),fail=e=>({ok:false,errors:[].concat(e)});
const state=()=>({values:raw(),knobs:Object.fromEntries(KNOBS.map(k=>[k.id,KN[k.id]||0])),preset:PICK,showing:EX?EX.g:on?'gravity':'weightless',calculating:!!want});
const side=(P,k)=>{const p=P[k],q=S[0][k],low=Math.min(...Array.from({length:NB},(_,i)=>p[i*3+2]));return{tip:[r2(p[0]),r2(p[1]),r2(p[2])],projection:r2((p[0]-b0[0])*bn[0]+(p[1]-b0[1])*bn[1]+(p[2]-b0[2])*bn[2]),movedByGravity:r2(H(p[0]-q[0],p[1]-q[1],p[2]-q[2])),collarboneToTip:r2(H(p[0],p[1]-frontZ(0,NZ*LS),p[2]-NZ*LS)),tipToFold:r2(NIMF(p)),lowest:r2(low),dent:r2(dent(p))};};
const results=()=>{if(!SDONE)return fail('計算がまだ終わっていません。calculate() を待ってください');const P=S[1],o={ok:true,units:'cm, mL',right:side(P,0)};if(P[1]!==P[0])o.left=side(P,1);else o.tipDistance=r2(2*P[0][0]);return{...o,volume:ml(),baseWidth:r2(2*a/Math.sqrt(rho)),baseHeight:r2(2*a*Math.sqrt(rho)),note:$('ms').textContent};};
const check=(o,lo,hi,known,what)=>{const e=[];if(!o||typeof o!='object'||Array.isArray(o))return[what+'は {項目: 数値} の形で渡してください'];for(const[i,z]of Object.entries(o)){if(!known(i)){e.push(i+': この'+what+'はありません');continue;}if(typeof z!='number'||!isFinite(z))e.push(i+': 数値ではありません');else if(z<lo(i)||z>hi(i))e.push(`${i}: ${z} は範囲の外です(${lo(i)} 〜 ${hi(i)})`);}return e;};
const go=async f=>{if(EX)endEx();const w=wait();f();clearTimeout(tm);if(!want)calc();const r=await w;return r.ok?results():fail(r.error);};
return{
// what can be changed: the 39 inputs with range, meaning, basis and order of use; the knobs; the presets
describe:()=>({how:'preset() か set() か knobs() で変えると計算し、終わったら results() と同じ結果を返します。画像は picture() です。値はcm、mL、度など、itemsのunitに従います。',order:'priorityは画像に合わせるときに動かす順(1が先、0は固定)です。',items:PARAMS.items.map(({steps,ask,group,...p})=>({...p,group:PARAMS.groups[group]})),knobs:KNOBS.map(k=>({...k,min:-1,max:1})),presets:names(),state:state()}),
state,results,
// changes inputs, e.g. set({S:20,d:17}). Nothing changes when one of the values is not accepted
set:async o=>{const e=check(o,i=>info.get(i).min,i=>info.get(i).max,i=>info.has(i),'項目');if(o&&o.E>0&&!WS||o&&o.O>0&&!SEW)e.push('E と O は、先に move() を一度実行すると使えます');if(e.length)return fail(e);
return go(()=>{for(const i in o)put(i,o[i]);if('r' in o){LV0=ml();}calc();});},
// turns the simple controls, each from -1 to 1, e.g. knobs({size:.3,lift:-.5})
knobs:async o=>{const e=check(o,()=>-1,()=>1,i=>KNOBS.some(k=>k.id===i),'つまみ');if(e.length)return fail(e);return go(()=>{turn({...KN,...o});clearTimeout(tm);calc();});},
preset:async n=>{const p=PRESETS.groups.flatMap(g=>g.items).find(p=>p.name===n);return p?go(()=>preset(p.values,p.name)):fail('その名前のプリセットはありません: '+names().join('、'));},
reset:()=>go(()=>$('rs').onclick()),
// 'walk' or 'run': swing of the tip against the trunk over one stride (cm). A leaning body stands up first. stop() returns to the standing shape
move:async k=>{if(k!='walk'&&k!='run')return fail("'walk' か 'run' を渡してください");if(val('p')||val('q')){const r=await go(()=>{put('p',0);put('q',0);calc();});if(!r.ok)return r;}if(!SDONE)return fail('計算がまだ終わっていません');const w=wait();startEx(k);if(!EX){waiting=[];return fail($('ms').textContent);}const r=await w;return r.ok?{ok:true,swing:$('xa').textContent,total:$('xq').textContent,strandStretch:$('xc').textContent,strandForce:$('xd').textContent,skinStretch:$('xe').textContent}:fail(r.error);},
stop:()=>{endEx();on=1;show(0);return state();},
// PNG as a data address. yaw: 0 front, 90 side, 180 back; pitch: 90 from above; outline: the shape of the other state in orange
picture:({yaw:y=35,pitch=17,zoom=1,weightless=false,outline=false,mesh=false}={})=>{if(!S[1]||!S[1].length)return fail('計算がまだ終わっていません');endShake(true);const old=[yaw,pit,zm,on,$('gh').checked,$('mh').checked];yaw=y*PI/180;pit=pitch*PI/180;zm=Math.max(.7,Math.min(3,zoom));on=weightless?0:1;$('gh').checked=outline;$('mh').checked=mesh;
let u;try{const c=EX&&!weightless?cur:S[on];render(c,S[1-on]);u=$('c').toDataURL('image/png');}finally{let h,m;[yaw,pit,zm,on,h,m]=old;$('gh').checked=h;$('mh').checked=m;draw();}return u;},
// the present shape as an entry for presets.json (posture is left out)
presetEntry:name=>{const o={},now=raw();for(const i of ids)if(i=='v'||i in PRESETS.base&&Math.abs(now[i]-PRESETS.base[i])>1e-9)o[i]=+now[i].toFixed(4);return JSON.stringify({name:String(name),values:o});},
};})();

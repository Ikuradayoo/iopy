// Runs the calculation beside the page, so the screen never stops. Messages in: {job, type: 'solve' | 'motion' | 'stop', ...}.
// Messages out: {job, p} progress 0..1, {job, r} result, {job, error}. A new job ends the one before.
// 'swing' {at, free, from, damping}: the body is held at this place (cm) and moved by hand, free: it was let go; {live, trunk, rate}
// come back, rate being the speed against the clock, and {calm} when everything is at rest again (Rust version only).
// 'turn' {p, q}, and {raw, load, stretch} when an input changed: the body is turned or the sliders are moved by hand; shapes {live} come back until another message ends it (Rust version only).
import { solve, motion } from '../engine-js/engine.js';
const run=globalThis.RUST||{solve,motion}; // build.mjs sets RUST in the Rust version; an old browser falls back to JS
let cur=0,next=null,hand=null,held=null;postMessage({can:{turn:!!run.turn,swing:!!run.swing}});
const tick=new MessageChannel(); // gives waiting messages a turn without the delay of setTimeout
tick.port1.onmessage=e=>{if(e.data===cur&&next)next();};
// one piece of time of a swing, as long as the time since the last one; a slow device falls behind and shows slow motion
const swing=()=>{const h=held,t=performance.now(),d=(t-h.t)/1000;if(d<.014){setTimeout(()=>{if(held===h&&next===swing)swing();},3);return;}h.t=t;
const n=Math.round(Math.min(d,.05)/run.swingStep);let i=0,r;do{const k=Math.min(4,n-i);r=run.swing(h.at,k);i+=k;}while(i<n&&performance.now()-t<40);h.rate+=(i*run.swingStep/d-h.rate)*.1;h.time+=i*run.swingStep;postMessage({...r,rate:h.rate,job:h.job});
// at rest: let go, back in its place, and nothing moved for a tenth of a second
if(h.time-h.seen>.1){const still=h.last&&r.live.every((p,k)=>p.every((v,i)=>Math.abs(v-h.last[k][i])<.02));h.last=r.live;h.seen=h.time;if(h.free&&(still&&r.trunk.every((v,i)=>i>5||Math.abs(v)<.05)||h.time-h.let>6)){held=next=null;postMessage({calm:true,job:h.job});return;}}
tick.port2.postMessage(cur);};
onmessage=({data:m})=>{if(m.type==='swing'){if(!run.swing)return;if(m.from){hand=null;cur=m.job;run.beginSwing(m);held={job:m.job,t:performance.now(),time:0,seen:0,let:0,rate:1};next=swing;}if(!held||m.job!==held.job)return;if(m.free&&!held.free)held.let=held.time;held.at=m.at;held.free=m.free;if(m.from)swing();return;}
held=null;if(m.type==='turn'){if(!run.turn)return;const first=!hand,now=m.raw?m:hand&&hand.now;hand={p:m.p,q:m.q,now};if(!first)return;cur=m.job;if(!m.raw)run.beginTurn();next=()=>{let look;if(hand.now){look=run.follow(hand.now);hand.now=null;}postMessage({look,live:run.turn(hand.p,hand.q,look?30:16)});tick.port2.postMessage(cur);};next();return;}
hand=null;cur=m.job;next=null;if(m.type==='stop')return;
const g=m.type==='motion'?run.motion(m):run.solve(m),t0=performance.now();
next=()=>{try{const t=performance.now();let o;do o=g.next();while(!o.done&&performance.now()-t<40);
if(o.done){next=null;postMessage({job:m.job,r:{...o.value,ms:performance.now()-t0}});}else{postMessage({job:m.job,p:o.value});tick.port2.postMessage(m.job);}}
catch(e){next=null;postMessage({job:m.job,error:String(e&&e.message||e)});}};
next();};

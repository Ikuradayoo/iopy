// Runs the calculation beside the page, so the screen never stops. Messages in: {job, type: 'solve' | 'motion' | 'stop', ...}.
// Messages out: {job, p} progress 0..1, {job, r} result, {job, error}. A new job ends the one before.
// 'turn' {p, q}, and {raw, load, stretch} when an input changed: the body is turned or the sliders are moved by hand; shapes {live} come back until another message ends it (Rust version only).
import { solve, motion } from '../engine-js/engine.js';
const run=globalThis.RUST||{solve,motion}; // build.mjs sets RUST in the Rust version; an old browser falls back to JS
let cur=0,next=null,hand=null;postMessage({can:{turn:!!run.turn}});
const tick=new MessageChannel(); // gives waiting messages a turn without the delay of setTimeout
tick.port1.onmessage=e=>{if(e.data===cur&&next)next();};
onmessage=({data:m})=>{if(m.type==='turn'){if(!run.turn)return;const first=!hand,now=m.raw?m:hand&&hand.now;hand={p:m.p,q:m.q,now};if(!first)return;cur=m.job;if(!m.raw)run.beginTurn();next=()=>{let look;if(hand.now){look=run.follow(hand.now);hand.now=null;}postMessage({look,live:run.turn(hand.p,hand.q,look?30:16)});tick.port2.postMessage(cur);};next();return;}
hand=null;cur=m.job;next=null;if(m.type==='stop')return;
const g=m.type==='motion'?run.motion(m):run.solve(m),t0=performance.now();
next=()=>{try{const t=performance.now();let o;do o=g.next();while(!o.done&&performance.now()-t<40);
if(o.done){next=null;postMessage({job:m.job,r:{...o.value,ms:performance.now()-t0}});}else{postMessage({job:m.job,p:o.value});tick.port2.postMessage(m.job);}}
catch(e){next=null;postMessage({job:m.job,error:String(e&&e.message||e)});}};
next();};

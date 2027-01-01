// The Rust engine (WebAssembly) with the same two generators as engine-js: solve() and motion().
import { bobOf } from '../common/gait.js';
import { NN } from '../common/grid.js';
// order of the inputs in memory, see Inputs in src/shape.rs
export const INPUT_ORDER='v b f m k p q G S T U W D Q E O A R K X B C J x h l N e r u d I L M j F n w P'.split(' ');
// seconds per step while the body is moved by hand, and the damping input as 1/s
export const SWING_DT=1.25e-3;
const rate=damping=>Math.max(0,(damping-.115)/.0162);
export const createRust=wasm=>{
  const x=new WebAssembly.Instance(new WebAssembly.Module(wasm),{}).exports;
  const at=id=>new Float64Array(x.memory.buffer,x.buffer(id),x.buffer_len(id)),get=id=>at(id).slice();
  // memory can move when it grows, so every access asks for the address again
  const put=(id,a)=>{x.buffer(id);at(id).set(a);};
  const go=function*(a,b,tot){let n=0,left;while((left=x.run(60))>0){n+=60;yield(a+Math.min(1,n/(n+left))*b)/tot;}};
  const inputs=({raw,load,stretch})=>{put(21,INPUT_ORDER.map(i=>raw[i]));if(load)put(27,load);if(stretch)put(28,stretch);return[load?1:0,stretch?1:0];},prepare=o=>x.shape(...inputs(o));
  // everything the drawing needs besides the points
  const around=(raw,load,tilted)=>{const f=get(22),v=i=>[...f.slice(i*3,i*3+3)],rad=Math.PI/180;return{rest:{P:get(23),Z:get(24),hc:f[16]},
        anchor:get(3),strand:get(11),wall:get(tilted?35:2),depth:get(25),weak:load&&raw.E>0?get(30):null,weakShare:load?get(29):null,
        trunk:{tA:get(16),tB:get(17),tC:get(18),tP:get(19)},
        k:{NZ:f[18],LS:f[19],th:raw.p*rad,ph:raw.q*rad,a:raw.r,rho:raw.u,ar0:raw.w,af:raw.n,GL:raw.G,gf:raw.A/100,GMX:raw.X/100,gw:raw.R/100,gu:raw.C/100,gv:raw.B/100,gvS:f[15],b0:v(0),bn:v(1),E1:v(2),E2:v(3),BO3:v(4),sg:1}};};
  return{x,at,prepare,swingStep:SWING_DT,
    solve:function*({raw,load=null,stretch=null}){prepare({raw,load,stretch});
      const tilted=raw.q!==0,w0=900,w1=2400*(tilted?2:1),tot=w0+w1;
      x.begin(0);yield* go(0,w0,tot);const p0=get(0);
      x.begin(1);yield* go(w0,w1,tot);const a=get(0),p1=[a,tilted?get(26):a];
      return{finite:[p0,...p1].every(p=>p.every(Number.isFinite)),by:'Rust',S:[[p0,p0],p1],...around(raw,load,tilted)};},
    // while the body is turned by hand: beginTurn() once, then turn() again and again, for about ms milliseconds each
    beginTurn:()=>x.begin_turn(),
    // new inputs while the shape is shown: it goes on from the present one
    follow:o=>{x.follow(...inputs(o));return around(o.raw,o.load,o.raw.q!==0);},
    turn:(p,q,ms)=>{const t=performance.now();do x.turn(p,q,8);while(performance.now()-t<ms);return[get(0),get(26)];},
    // the body is moved by hand: beginSwing() once with both sides of the balance, then swing() with the place of the hand (cm)
    beginSwing:({from,damping},dt=SWING_DT)=>{x.begin_swing();put(0,from[0]);put(26,from[1]);x.hold(rate(damping),dt);},
    swing:(h,steps)=>{x.swing(...h,steps);return{live:[get(0),get(26)],trunk:get(36)};},
    motion:function*({kind,damping}){const c=rate(damping);x.begin_motion(kind==='run'?1:0,c);yield* go(0,1,1);
      const n=x.frames_len()/(NN*3),all=new Float32Array(x.memory.buffer,x.frames(),x.frames_len()),frames=[];for(let i=0;i<n;i++)frames.push(all.slice(i*NN*3,(i+1)*NN*3));
      if(n<30||!at(0).every(Number.isFinite))return{failed:true};
      const t=get(34),track=[];for(let i=0;i<t.length;i+=4)track.push([...t.slice(i,i+4)]);const T=kind==='run'?2/2.8:1,sc=at(20);
      return{kind,by:'Rust',wall:get(2),depth:get(25),T,t0:(kind==='run'?2:1)*T,damping:c,frames,track,bob:bobOf(kind),anchor:get(3),strand:get(11),free:get(12),force:sc[3],cq:sc[4],e0:get(31),e1:get(32),f1:get(33)};}};
};

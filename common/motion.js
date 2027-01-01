// What a finished run or walk means for the strands and the skin. Shared by both versions.
import { E, NE, NB, FR, H } from './grid.js';
// stretch of every edge of the skin: largest over the cycle, and relative to the average (input O uses it)
export const skinStretch=(frames,P0)=>{const l0=new Float64Array(NE),pe=new Float64Array(NE),eM=new Float64Array(NE),skin=[];E.forEach((e,k)=>l0[k]=H(P0[e[0]*3]-P0[e[1]*3],P0[e[0]*3+1]-P0[e[1]*3+1],P0[e[0]*3+2]-P0[e[1]*3+2]));
for(const P of frames){const c=new Float32Array(NB),w=new Float32Array(NB);
E.forEach(([i,j],k)=>{if(i>=NB||j>=NB)return;const e=pe[k]=Math.max(0,H(P[i*3]-P[j*3],P[i*3+1]-P[j*3+1],P[i*3+2]-P[j*3+2])/l0[k]-1);c[i]+=e;w[i]++;c[j]+=e;w[j]++;});for(let i=0;i<NB;i++)c[i]*=100/(w[i]||1);skin.push(c);pe.forEach((v,k)=>eM[k]=Math.max(eM[k],v));pe.fill(0);}
let q=0,n=0;E.forEach(([i,j],k)=>{if(Math.min(i,j)<FR){q+=eM[k]*l0[k];n+=l0[k];}});return{skin,stretch:eM.map(v=>Math.min(4,v*n/q))};};
// stretch (%) and force (gf per cm2) of every strand in every frame; m: result of motion()
export const strandMaps=m=>{const A=[],B=[];for(const P of m.frames){const a=new Float32Array(NB),b=new Float32Array(NB);for(let i=0;i<FR;i++){const h=H(P[i*3]-m.anchor[i*3],P[i*3+1]-m.anchor[i*3+1],P[i*3+2]-m.anchor[i*3+2])/m.free[i]-1;if(h>0){a[i]=h*100;b[i]=m.force*m.strand[i]*(h+m.cq*h*h);}}A.push(a);B.push(b);}return[A,B];};

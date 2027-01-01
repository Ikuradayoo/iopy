import { PI } from './grid.js';
// trunk motion: walk = 2 steps/s, run = 2.8 steps/s with a flight phase; sway and twist once per stride
export const GAIT={walk:{f:2,z:1.9,x:2.4,ya:.65,tw:3.5,ro:1.55,pt:1.95},run:{f:2.8,b:.7,x:1.25,ya:.6,tw:8,ro:3.2,pt:1.5}};
// trunk motion in the chest frame. f = steps/s; z, x, ya = half of the up-down, sideways and forward-back range (cm); tw, ro, pt = half of the twist, side tilt and forward tilt (degrees)
export function pose(m,t){const w=2*PI*m.f,h=w/2,q=PI/180;return{ro:m.ro*q*Math.sin(h*t),tw:m.tw*q*Math.sin(h*t+PI/2),pt:m.pt*q*Math.sin(w*t),dx:m.x*Math.sin(h*t),dy:m.ya*Math.sin(w*t),w,h};}
// height of the trunk over one stride (360 values, cm), from its acceleration
export const bobOf=g=>{const m=GAIT[g],w=2*PI*m.f,T=2/m.f,N=360,bob=[],az=t=>{const p=(t*m.f)%1;return m.b?981*((p<m.b?PI/2/m.b*Math.sin(PI*p/m.b):0)-1):-m.z*w*w*Math.cos(w*t);};let v=[0],x=[0];const a=[...Array(N)].map((_,i)=>az(6*T+i*T/N)),q=a.reduce((p,q)=>p+q)/N;for(let i=0;i<N;i++)v.push(v[i]+(a[i]-q)*T/N);const mv=v.reduce((p,q)=>p+q)/v.length;for(let i=0;i<N;i++)x.push(x[i]+(v[i]-mv)*T/N);const mm=x.reduce((p,q)=>p+q)/x.length;for(let i=0;i<N;i++)bob.push(x[i]-mm);return bob;};

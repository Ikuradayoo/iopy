// The calculation of the JS version. The formulas are the lines of the original page, moved here without a change
// (tests/check-engine.mjs compares the results bit by bit). Lengths in cm, forces in gram-force, motion in seconds.
import { M, JM, H, PI, MX, KO, cn, st, nd, T, E, NN, FR, NB, FX, NT, NE, TF, wa, vol } from '../common/grid.js';
import { TZ0, TDZ, TN, tA, tB, tC, tP, fn, frontZ } from '../common/trunk.js';
import { bodyBMI, GY, GZ, g1, g2, face, at2 } from '../common/measure.js';
import { GAIT, pose, bobOf } from '../common/gait.js';

let rho=1,IN=null,ITER=null;const K=150,val=i=>IN[i];
let af=1,ar0=2,RZ=null,RP=null,ks=1,th=0,ph=0,tk=0,X0=8,a=8.5,hf=1,sl=0,BB=.3,CS=.02,NP=2,b0=[0,0,0],bn=[0,1,0],KF=.395,slp=1,sk=0;const RC=0.052;
let NZ=13.6;
const AN0=[[-12,5.4,.06],[-8,5.4,.06],[-5,6,.07],[-3,8.6,.09],[-1,13,.11],[1,16.4,.12],[4,17,.13],[7,15.6,.17],[10,14.1,.19],[13,13.5,.19],[22,13.3,.2],[27,13.2,.3],[35,14.9,.375],[42,16.6,.36],[50,17.65,.3],[58,17.4,.28],[70,17.2,.27]];
const CTF=[[-12,-2.2,.03],[-8,-2.2,.03],[-4,-1.7,.05],[-2,-.6,.08],[0,.93,.12],[1,2,.13],[2,2.8,.15],[3,3.4,.16],[4,3.88,.17],[5,4.3,.17],[6,4.65,.17],[7,4.88,.17],[8,5.03,.17],[9,5.12,.17],[10,5.18,.17],[12,5.2,.18],[14,5.22,.2],[16,5.2,.22],[20,5.05,.28],[24,4.9,.35],[29,5.7,.44],[35,6.7,.5],[42,5.9,.45],[50,4.3,.3],[58,2.6,.2],[70,2,.2]];
const BKG=[[-12,-7.2,-.05],[-8,-7.4,-.05],[-4,-8,-.07],[0,-9,-.1],[6,-10,-.13],[12,-10.5,-.15],[16,-10.3,-.15],[22,-9.2,-.17],[30,-7.8,-.2],[35,-7.5,-.22],[42,-8.9,-.23],[50,-11.5,-.24],[58,-10.6,-.2],[70,-9,-.2]];
const PW=[[-12,2],[-4,2],[0,2.1],[6,2.35],[11,2.65],[20,2.6],[28,2.35],[40,2.2],[70,2.2]];
const lin=(t,s,d)=>{let i=0;while(i<t.length-2&&s>t[i+1][0])i++;const u=Math.max(0,Math.min(1,(s-t[i][0])/(t[i+1][0]-t[i][0]))),v=q=>q[1]+(q[2]||0)*d;return v(t[i])*(1-u)+v(t[i+1])*u;};
let LS=1,PH0=6.4;
function mkT(bmi,ht,ky,ti){LS=ht/163;const d=Math.max(-10,Math.min(30,bmi-25.3)),fr=new Float64Array(TN),bk=new Float64Array(TN),n=5/TDZ|0;let yk=0;
const sm=(q)=>{const o=new Float64Array(TN);for(let i=0;i<TN;i++){let a=0,b=0;for(let k=-n;k<=n;k++){const j=Math.max(0,Math.min(TN-1,i+k)),w=Math.exp(-.5*(k*TDZ/1.3)**2);a+=w*q[j];b+=w;}o[i]=a/b;}q.set(o);};
for(let i=0;i<TN;i++){const z=TZ0+i*TDZ,s=NZ-z/LS;tA[i]=LS*lin(AN0,s,d);tP[i]=lin(PW,s,0);const zf=Math.max(-10,Math.min(NZ,z/LS));fr[i]=LS*(5+lin(CTF,s,d)-zf*Math.tan(PH0*PI/180)-Math.max(-14,z/LS)*Math.tan(ti*PI/180));bk[i]=LS*(lin(BKG,s,d)-Math.max(-14,z/LS)*Math.tan(ti*PI/180));
const u=Math.max(0,Math.min(1,(z/LS+10)/24)),g=ky*u*u*(3-2*u);yk+=Math.tan(g*PI/180)*TDZ;fr[i]+=yk;bk[i]+=yk;}
[tA,tP,fr,bk].forEach(sm);for(let i=0;i<TN;i++){tC[i]=(fr[i]+bk[i])/2;tB[i]=(fr[i]-bk[i])/2;}
}
const gr=(x,y,z)=>{const h=.03;return[(fn(x+h,y,z)-fn(x-h,y,z))/(2*h),(fn(x,y+h,z)-fn(x,y-h,z))/(2*h),(fn(x,y,z+.15)-fn(x,y,z-.15))/.3];};
mkT(25,163,0,0);
let FN=1,UA=.8,UL=5,US=0,LD=45,LO=.65,AX=1,TAX=null;let FL=40,FB=.1,AP=[.2,1,.5,1],OW=8,HK=4;
const push=(P,i,o)=>{if(!o&&P[i]<.05)P[i]=.05;const x=P[i],y=P[i+1],z=P[i+2];if(y>32||fn(x,y,z)>=1.02)return;const e=fn(x,y,z),g=gr(x,y,z),k=(1.02-e)/(g[0]*g[0]+g[1]*g[1]+g[2]*g[2]);P[i]+=k*g[0];P[i+1]+=k*g[1];P[i+2]+=k*g[2];};
let GMX=0,GZT=2,GET=.9,NS=0,gvS=0;
function tipShift(r){gvS=0;if(!NS)return r;const P=r.P,Q=P.slice(),inv=w=>{const t=((w%(2*PI))+2*PI)%(2*PI);let s=t/(2*PI);for(let k=0;k<12;k++)s-=(2*PI*s-.55*Math.sin(2*PI*s)-t)/(2*PI-.55*2*PI*Math.cos(2*PI*s));return((s%1)+1)%1;},at=(g,s,c)=>{if(g<=0)return Q[c];const n=cn[g],x=s*n,j=Math.floor(x),f=x-j,a=(st[g]+j%n)*3,b=(st[g]+(j+1)%n)*3;return Q[a+c]*(1-f)+Q[b+c]*f;};
for(let i=0;i<FR;i++){const p=nd[i][0]/M,w=wa(nd[i][1]),x=p*Math.sin(w),y=p*Math.cos(w)-NS*(1-p*p),q=Math.min(1,H(x,y))*M,s=inv(Math.atan2(x,y)),g=Math.min(M-1,Math.floor(q)),f=q-g;for(let c=0;c<3;c++)P[i*3+c]=at(g,s,c)*(1-f)+at(g+1,s,c)*f;}gvS=((P[0]-Q[0])*E2[0]+(P[1]-Q[1])*E2[1]+(P[2]-Q[2])*E2[2])/(a*Math.sqrt(rho));return r;}
function rest(V){return tipShift(rest0(V));}
function rest0(V){
const Y0=frontZ(X0,0),G=gr(X0,Y0,0),gl=H(...G),n=G.map(v=>v/gl),q=H(n[0],n[1]),e1=[n[1]/q,-n[0]/q,0],e2=[-n[0]*n[2]/q,-n[1]*n[2]/q,q];
const sx=1/Math.sqrt(rho),sz=Math.sqrt(rho);bn=n;const w0=.02/gl;b0=[X0+w0*n[0],Y0+w0*n[1],w0*n[2]];
let hc=0;{let l=0,h=60;for(let i=0;i<50;i++){hc=(l+h)/2;PI*hc*(3*a*a+hc*hc)/6<V?l=hc:h=hc;}}
if(hc<.6*a){const mr=ar0>.8*a*sz?0:Math.max(3,Math.min(M-2,Math.round(M*ar0/a)));const P=new Float64Array(NN*3),W=new Float64Array(NN),Z=new Float64Array(NN),R=(a*a+hc*hc)/2/hc;nd.forEach(([i,s],m)=>{if(i>M)return;const w=wa(s),qs=H(sx*Math.sin(w),sz*Math.cos(w)),d=rg(i,a,qs,mr),p=[X0,Y0,0].map((o,c)=>o+d*(Math.sin(w)*sx*e1[c]+Math.cos(w)*sz*(1+US*Math.max(0,Math.cos(w))**2)*e2[c]));for(let k=0;k<6;k++){const g=gr(...p),q=(1-fn(...p))/(g[0]**2+g[1]**2+g[2]**2);for(let c=0;c<3;c++)p[c]+=q*g[c];}const u=Math.sqrt(R*R-d*d)-(R-hc);P.set(p.map((x,c)=>x+u*n[c]),m*3);Z[m]=d*qs;W[m]=Math.min(1,1.5*Math.max(0,Math.cos(w))*Math.sin(PI/2*d/a));});return grow({P,W,V,Z,hc},[X0,Y0,0],e1,e2,n,a*sx,a*sz);}
const f=c=>{const R=H(a,c),g=R/16;let s=0;for(let x=-R+g/2;x<R;x+=g)for(let y=-R+g/2;y<R;y+=g)for(let z=-R+g/2;z<R;z+=g)if(x*x+y*y+z*z<R*R){const p=[X0,Y0,0].map((o,i)=>o+(c+z)*n[i]+x*sx*e1[i]+y*sz*e2[i]);if(p[1]>0&&fn(...p)>1)s++;}return s*g*g*g;};
let lo=-6,hi=20;for(let i=0;i<14;i++){const m=(lo+hi)/2;f(m)<V?lo=m:hi=m;}
const c=lo,R=H(a,c),P=new Float64Array(NN*3),W=new Float64Array(NN),Z=new Float64Array(NN),at=(t,w)=>{const u=R*Math.sin(t)*Math.sin(w),v=R*Math.sin(t)*Math.cos(w)*(1+US*Math.max(0,Math.cos(w))**2),k=c+R*Math.cos(t);return[X0,Y0,0].map((o,i)=>o+k*n[i]+u*sx*e1[i]+v*sz*e2[i]);};
const tl=w=>{let l=.2,h=3.1;for(let k=0;k<22;k++){const x=(l+h)/2,p=at(x,w);fn(...p)>1&&p[1]>-3?l=x:h=x;}return l;};let LM=99,LA=0;for(let k=0;k<24;k++){const w=PI*k/12,q=tl(w)*R*H(sx*Math.sin(w),sz*Math.cos(w));LM=Math.min(LM,q);LA+=q/24;}const mr=ar0>.8*LM?0:Math.max(3,Math.min(M-2,Math.round(M*ar0/LA)));
nd.forEach(([i,s],m)=>{if(i>M)return;const w=wa(s),l=tl(w),qs=H(sx*Math.sin(w),sz*Math.cos(w)),t=rg(i,l*R,qs,mr)/R;Z[m]=t*R*qs;P.set(at(t,w),m*3);W[m]=Math.min(1,1.5*Math.max(0,Math.cos(w))*Math.sin(t));});
return grow({P,W,V,Z,hc},[X0,Y0,0],e1,e2,n,a*sx,a*sz);}
const rg=(i,L,q,m)=>{const e=ar0/q;if(!m)return L*i/M;return i<=m?e*i/m:e+(L-e)*(i-m)/(M-m);};
let gm=.95,gf=0,gk=6,gu=0,gv=0,gw=.65,LQ=.6,LT=0,LV=0,LH=0,cq=0,tu=0,to=0,E1=[1,0,0],E2=[0,0,1],BO3=[0,0,0],GL=1,gs=-.4,KL=1.7,CQ=5,FI=.8,GT=1.5,FT=1;
const onch=(P,m)=>{for(let t=0;t<5;t++){const x=P[m],y=P[m+1],z=P[m+2],e=fn(x,y,z),g=gr(x,y,z),q=(1.02-e)/(g[0]*g[0]+g[1]*g[1]+g[2]*g[2]);P[m]+=q*g[0];P[m+1]+=q*g[1];P[m+2]+=q*g[2];}};
const UPA=(i,r)=>{if(!(UA>0))return 1;const c=Math.cos(wa(nd[i][1])),d=r.Z[i]-r.Z[FR+(i-NB)%JM];return 1-.97*UA*Math.min(1,Math.max(0,c)*1.4)*Math.exp(-((d/UL)**4));};
function outer(r,e1,e2,ax,az){r=outer0(r,e1,e2,ax,az);const P=r.P,t=TAX=new Float64Array(NN);r.Vx=0;if(AX>0){const v0=vol(P);for(let i=FR;i<FX;i++){const w=wa(nd[i][1]),u=w>PI?w-2*PI:w,j=i<NB?i-FR:(i-NB)%JM,d=r.Z[i]-r.Z[FR+j],h=AX*Math.max(Math.exp(-(((u-1)/.55)**2)-((d-3.4)/1.7)**2),.6*Math.exp(-(((u-1.75)/.5)**2)-((d-2.6)/1.8)**2));t[i]=h;const g=gr(P[i*3],P[i*3+1],P[i*3+2]),l=H(...g);for(let c=0;c<3;c++)P[i*3+c]+=h*g[c]/l;}r.Vx=sg*(vol(P)-v0);}return r;}
function outer0(r,e1,e2,ax,az){const P=r.P;for(let j=0;j<JM;j++){const w=wa(j/JM),u=Math.sin(w)*ax,v=Math.cos(w)*az,l=H(u,v),d=[0,1,2].map(c=>(u*e1[c]+v*e2[c])/l),o=(FR+j)*3,p=[P[o],P[o+1],P[o+2]];onch(p,0);const W=Math.max(.4,d[0]<0?Math.min(OW,(p[0]-.06)/-d[0]):OW);
for(let i=1;i<=KO;i++){for(let c=0;c<3;c++)p[c]+=d[c]*W/KO;onch(p,0);if(p[0]<.05)p[0]=.05;const m=st[M+i]+j;P[m*3]=p[0];P[m*3+1]=p[1];P[m*3+2]=p[2];r.Z[m]=r.Z[FR+j]+W*i/KO;}}
if(FL>0){const n=bn,ht=i=>(P[i*3]-b0[0])*n[0]+(P[i*3+1]-b0[1])*n[1]+(P[i*3+2]-b0[2])*n[2],foot=()=>{const q=P.slice();for(let i=FR;i<NN;i++)onch(q,i*3);return q;},v0=vol(foot()),C=new Float64Array(NN),X=new Float64Array(NN*3),i0=st[M-6],i1=st[M+7];E.forEach(e=>{C[e[0]]++;C[e[1]]++;});
for(let k=0;k<FL;k++){X.fill(0);for(const [i,j] of E)for(let c=0;c<3;c++){X[i*3+c]+=P[j*3+c];X[j*3+c]+=P[i*3+c];}for(let i=i0;i<i1;i++){const f=.5*Math.min(1,(nd[i][0]-(M-7))/3,(M+8-nd[i][0])/3)*(FB+(1-FB)*Math.pow((1+Math.cos(wa(nd[i][1])))/2,.7));for(let c=0;c<3;c++)P[i*3+c]+=f*(X[i*3+c]/C[i]-P[i*3+c]);push(P,i*3);}}
const dv=sg*(vol(P)-v0)/r.V;for(let i=0;i<st[M-3];i++){const f=Math.max(0,ht(i))*dv*Math.min(1,(M-3-nd[i][0])/4);for(let c=0;c<3;c++)P[i*3+c]-=f*n[c];}}
return r;}
function grow(r,O,e1,e2,n,ax,az){E1=e1;E2=e2;BO3=O;const P=r.P,q=[];let hm=0;for(let i=0;i<NB;i++){const d=[P[i*3]-O[0],P[i*3+1]-O[1],P[i*3+2]-O[2]],dt=v=>d[0]*v[0]+d[1]*v[1]+d[2]*v[2];q.push([dt(e1),dt(e2),dt(n)]);hm=Math.max(hm,q[i][2]);}
if(!cq&&!tu&&!to)return outer(r,e1,e2,ax,az);const ce=Math.min(cq,.93)*Math.min(1,(a/r.hc)**2);const k0=q.map(p=>p[2]),fl=k0.map((k,i)=>k),pr=q.map(p=>Math.min(1,H(p[0]/ax,p[1]/az))),lo=[];for(let j=0;j<JM;j++)lo.push(q[FR+j][2]);
const base=nd.slice(0,NB).map(([i,t])=>{const x=t*JM,j=Math.floor(x)%JM,f=x-Math.floor(x);return(lo[j]*(1-f)+lo[(j+1)%JM]*f);}),bz=q.map((p,i)=>base[i]*pr[i]*pr[i]);
const V=h=>{let v=0;for(const [i,j,k] of T)if(Math.max(i,j,k)<NB)v+=((q[j][0]-q[i][0])*(q[k][1]-q[i][1])-(q[j][1]-q[i][1])*(q[k][0]-q[i][0]))*(h[i]+h[j]+h[k])/6;return v;};
const h0=q.map((p,i)=>p[2]-bz[i]),h1=h0.map((h,i)=>i<FR?h*(1-ce)+ce*hm*(1-(Math.sqrt(pr[i]*pr[i]+.12)-.3464)/.7119):h),f=V(h0)/V(h1);
for(let i=0;i<FR;i++){const h=h1[i]*f,t=Math.max(0,h/(hm*f)),u=q[i][0]+to*ax*t,v=q[i][1]+tu*az*t,k=h+bz[i];for(let c=0;c<3;c++)P[i*3+c]=O[c]+u*e1[c]+v*e2[c]+k*n[c];}
return outer(r,e1,e2,ax,az);}
const GN=[1,1,.985,.8],LP={};for(let n=18;n<=JM;n+=6){const c=[];for(let d=0;d<n;d++){let s=1;for(let k=1;k<4;k++)s+=2*GN[k]*Math.cos(2*PI*k*d/n);c.push(s/n);}LP[n]=c;}
const AW=z=>z<ar0-.01?1:z<ar0+.01?.5:0;
let DMG=null,WK=null,SKF=.4;
// weakening: the most loaded strands (95th percentile and above) lose the share w, the rest in proportion to their load
function mkW(e){let q=Float64Array.from(e);for(let k=0;k<4;k++){const a=new Float64Array(FR),c=new Float64Array(FR);for(const [i,j] of E)if(i<FR&&j<FR){a[i]+=q[j];a[j]+=q[i];c[i]++;c[j]++;}for(let i=0;i<FR;i++)q[i]=.5*q[i]+.5*a[i]/c[i];}const t=Array.from(q).sort((a,b)=>a-b),m=t[Math.floor(.95*FR)]||1;return q.map(v=>Math.min(1,v/m));}
let RST=null,START=null,SE=null,SKL=0,SEW=null,ANG=null,LWG=null,PBG=null,HSG=null,ANR=null;const setW=w=>{DMG=WK&&w>0?WK.map(v=>1-w*v):null;};const LP1={};for(let n=18;n<=JM;n+=6){const c=[];for(let d=0;d<n;d++){let s=1;for(let k=1;k<5;k++)s+=2*Math.cos(2*PI*k*d/n);c.push(s/n);}LP1[n]=c;}
function mkDy(g,c,strides=g=='walk'?2:3){const m=GAIT[g],w=2*PI*m.f,T=2/m.f,dt=7e-4,n=Math.round(strides*T/dt),h=w/2,tr=[],ev=Math.max(1,Math.round(T/36/dt)),RX=X0,RY=frontZ(X0,0)+4,RZ0=25*LS-NZ*LS;let q=0;
const d={g,T,dt,n,c,sm:.05,im:.8,t0:(strides-1)*T,e0:new Float64Array(FR),e1:new Float64Array(FR),f1:new Float64Array(FR),fr:[],tr,pose:t=>pose(m,t),az(t){const p=(t*m.f)%1;return m.b?981*((p<m.b?PI/2/m.b*Math.sin(PI*p/m.b):0)-1):-m.z*w*w*Math.cos(w*t);},acc(t){const u=Math.min(1,t/.25),s=pose(m,t),a=[-h*h*s.dx,-w*w*s.dy,d.az(t)];
// angular accelerations: twist about up, side tilt about forward (+ = toward this side), pitch about the side axis (+ = forward)
const A=-h*h*s.tw,B=-h*h*s.ro,C=-w*w*s.pt;a[0]+=-A*RY+B*RZ0;a[1]+=A*RX+C*RZ0;a[2]+=-B*RX-C*RY;
// gravity seen from the tilted chest
a[0]-=981*Math.sin(s.ro);a[1]-=981*Math.sin(s.pt);return a.map(v=>v*u);},rec(t,P){if(++q%4==0)tr.push([t,P[0],P[1],P[2]]);if(t>=d.t0-1e-9&&d.fr.length<36&&q%ev==0)d.fr.push(Float32Array.from(P));}};return d;}
function* sim(r,G,it,D0=[0,0,-1],ow,dy){let [gx,gy,gz]=D0;const D3=[gx,gy,gz],dn=dy?dy.n:0,dt=dy?dy.dt:0;let Ps,Fs,Vv,Po,ms,tm=0;
const P0=r.P,P=P0.slice(),W=r.W,D=(i,j)=>H(P0[i*3]-P0[j*3],P0[i*3+1]-P0[j*3+1],P0[i*3+2]-P0[j*3+2]);
const ar=T.map(([i,j,k])=>{const x=D(i,j),y=D(j,k),z=D(k,i),s=(x+y+z)/2;return Math.sqrt(Math.max(0,s*(s-x)*(s-y)*(s-z)));});
const L=new Float64Array(NE),w=new Float64Array(NE);E.forEach(([i,j,p,q],e)=>{const l=Math.max(.03,D(i,j)),u=(W[i]+W[j])/2;L[e]=l*(1+(sl*u+(Math.min(i,j)<FR?sk:0))*Math.min(1,((r.Z[i]-r.Z[j])/l)**2)+(SE&&Math.min(i,j)<FR?SKL*SE[e]:0));w[e]=SKF*ks*KF*K*(ar[p]+(q===undefined?0:ar[q]))/l*(1+(hf-1)*u)*(1+(af-1)*AW((r.Z[i]+r.Z[j])/2));});
for(let i=0;i<NN;i++)push(P,i*3);
if(ow)ow.P=P;const R0=P.slice(),kt=new Float64Array(NN),aw=new Float64Array(NN),kc=ks*FT*5.25/r.hc/(1+(r.hc/5)**3);T.forEach((t,q)=>t.forEach(i=>{kt[i]+=kc*ar[q]/3;aw[i]+=ar[q]/3;if(i>=NB)kt[i]+=UPA(i,r)*ar[q]/3/(1/HK+(TAX?TAX[i]:0)/(ks*2*GT));}));if(dy&&dy.init)P.set(dy.init);const mk=new Float64Array(NN);for(let i=0;i<NN;i++)mk[i]=i<NB?1:Math.max(0,1-(r.Z[i]-r.Z[FR+(i-NB)%JM])/2);
const ct=[X0,frontZ(X0,0),0],pb=new Float64Array(NN*3);nd.forEach(([i,s],m)=>{if(i>M){for(let c=m*3;c<m*3+3;c++)pb[c]=R0[c];onch(pb,m*3);return;}const x=s*JM,j=Math.floor(x),f=x-j,p=(st[M]+j%JM)*3,q=(st[M]+(j+1)%JM)*3;for(let c=0;c<3;c++)pb[m*3+c]=ct[c]+((1-f)*P[p+c]+f*P[q+c]-ct[c])*i/M;onch(pb,m*3);});
const pat=()=>nd.forEach(([i,s],m)=>{if(i>M){for(let c=m*3;c<m*3+3;c++)pb[c]=R0[c];onch(pb,m*3);return;}const x=s*JM,j=Math.floor(x),f=x-j,p=(st[M]+j%JM)*3,q=(st[M]+(j+1)%JM)*3;for(let c=0;c<3;c++)pb[m*3+c]=ct[c]+((1-f)*P[p+c]+f*P[q+c]-ct[c])*i/M;onch(pb,m*3);});
const rl=new Float64Array(JM),ru=new Float64Array(JM*3),rt=new Float64Array(JM*3);for(let j=0;j<JM;j++){const p=(FR+j)*3,q=(FR+(j+1)%JM)*3,o=(FR+(j+JM-1)%JM)*3;rl[j]=H(P[q]-P[o],P[q+1]-P[o+1],P[q+2]-P[o+2])/2;}
const FR3=new Float64Array(NN*3),AN=new Float64Array(FR*3),hs=new Float64Array(FR),vs=new Float64Array(FR),ub=[0,0,0];let sv=0;const LA0=new Float64Array(FR),lw=new Float64Array(FR);{let q=0,t=0;for(let i=0;i<FR;i++){const [g,s]=nd[i],w=wa(s),p=g/M;lw[i]=(DMG?DMG[i]:1)*Math.exp(LT*(2*Math.pow(p,LQ)-1)+p*(LV*Math.cos(w)+LH*Math.sin(w)));q+=lw[i]*aw[i];t+=aw[i];}if(DMG){q=0;for(let i=0;i<FR;i++)q+=lw[i]/DMG[i]*aw[i];}for(let i=0;i<FR;i++)lw[i]*=t/q;ANG=AN;LWG=lw;PBG=pb;HSG=hs;ANR=r;if(dy){dy.lw=lw;dy.AN=AN;dy.LA0=LA0;}}for(let i=0;i<FR;i++){const fa=FN*a*(nd[i][0]/M)*Math.sin(wa(nd[i][1])),p=[0,1,2].map(c=>ct[c]+.7*(pb[i*3+c]-ct[c])+LO*a*(Math.cos(LD*PI/180)*E2[c]+Math.sin(LD*PI/180)*E1[c])+fa*E1[c]);p[0]=Math.max(.3,p[0]);for(let t=0;t<5;t++){const e=fn(...p),g=gr(...p),q=(1-e)/(g[0]**2+g[1]**2+g[2]**2);for(let c=0;c<3;c++)p[c]+=q*g[c];}const hb=Math.max(.6,(P0[i*3]-pb[i*3])*bn[0]+(P0[i*3+1]-pb[i*3+1])*bn[1]+(P0[i*3+2]-pb[i*3+2])*bn[2]);hs[i]=hb;vs[i]=aw[i]*hb;sv+=vs[i];AN.set(p,i*3);LA0[i]=Math.max(.8,H(P0[i*3]-p[0],P0[i*3+1]-p[1],P0[i*3+2]-p[2]))*(1+gs);}
let V0=vol(pb)+sg*(r.V+(r.Vx||0));const F3=FX*3,RA=new Float64Array(JM);for(let j=0;j<JM;j++){const w=wa(j/JM),c=Math.cos(w),q=Math.sin(w);RA[j]=slp>0?rl[j]/RC/slp*(c*c*(c>0?AP[0]*(1-.9*UA):AP[1])+q*q*(q>0?AP[2]:AP[3])):1e4;}const F3x=0,U=new Float64Array(NN*3),F=new Float64Array(NN*3),N=new Float64Array(NN*3),S=new Float64Array(NN),O=new Float64Array(NN*3),Q=new Float64Array(NN*3),C=new Float64Array(NN);E.forEach(e=>{C[e[0]]++;C[e[1]]++;});
const fm=gf*GMX,xm=(gk-1)/(gk+GZT),hm=fm>0?(1+GZT*xm*fm)/(1-xm*fm)-1:0,cm=1-GMX,kq=new Float64Array(FR);const Dg=new Float64Array(FR);const ug=[0,0,0],kg=new Float64Array(FR),dg=new Float64Array(FR);for(let i=0;i<FR;i++){vs[i]*=r.V/sv;const kb=FI*ks*2*GT*vs[i]/hs[i]/hs[i];kt[i]+=kb;
if(gf>0){const x=[0,1,2].map(c=>P0[i*3+c]-BO3[c]),u=x[0]*E1[0]+x[1]*E1[1]+x[2]*E1[2],v=x[0]*E2[0]+x[1]*E2[1]+x[2]*E2[2],ax=a/Math.sqrt(rho),az=a*Math.sqrt(rho),q=H(u/ax-gu,v/az-gv-gvS)/gw,Hg=3*gf*r.V/(PI*gw*gw*a*a),cone=1-(Math.sqrt(q*q+.04)-.2)/.8198,g=Math.max(0,Math.min(1,(1.15-q)/.3));kq[i]=(gk-1)*kb*g*cm;kg[i]=kq[i]+hm*kb*(1-g*cm);dg[i]=Math.max(0,1+Hg*cone-hs[i])*11*g/(1+11*g)*(1-GMX+GMX*GET);Dg[i]=dg[i];dg[i]*=kb+kg[i];kt[i]+=kg[i];}}
if(GMX>0&&gf>0)E.forEach(([i,j],e)=>{const di=i<FR?Dg[i]:0,dj=j<FR?Dg[j]:0,l=D(i,j);if(!di&&!dj||l<1e-6)return;let q=0;for(let c=0;c<3;c++){const x=P0[i*3+c]-P0[j*3+c]+(di-dj)*bn[c];q+=x*x;}L[e]*=1+GMX*(Math.sqrt(q)/l-1);});
// tests/check-prepare.mjs looks at the prepared values here
if(ITER&&!ow&&!dy){yield* ITER({P,R0,pb,AN,kt,aw,TAX,mk,kq,dg,vs,lw,LA0,L,w,RA,tA,tB,tC,tP},[it,G,FI,KL*GL,CQ,CS,BB,gf,gm,sg,r.V,r.Vx||0,V0,...bn,...D3,...ct]);return P;}
for(let k=0;k<it+dn;k++){const dm=k>=it;if(k>it){tm+=dt;const c=dy.acc(tm);gx=D3[0]=D0[0]-c[0]/981;gy=D3[1]=D0[1]-c[1]/981;gz=D3[2]=D0[2]-c[2]/981;}const gw=.931*G*(dy&&dy.init?1:Math.min(1,2*k/it)),g=gw*(1-FI);N.fill(0);for(let i=0;i<NN;i++){S[i]=kt[i]+G*aw[i];for(let c=i*3;c<i*3+3;c++)F[c]=kt[i]*(R0[c]+(i<FR?ub[c%3]:0)-P[c])+(i<FR&&gf>0?dg[i]*bn[c%3]+kq[i]*ug[c%3]:0)+(i<FR?FI*gw*vs[i]*D3[c%3]:TAX?gw*aw[i]*TAX[i]*D3[c%3]:0);}
if(KL*GL>0)for(let i=0;i<FR;i++){const I=i*3,x=P[I]-AN[I],y=P[I+1]-AN[I+1],z=P[I+2]-AN[I+2],l=Math.sqrt(x*x+y*y+z*z)||1e-6,h=l/LA0[i]-1;if(dm){const e=h>0?h+CQ*h*h:0;if(k==it)dy.e0[i]=e;else if(tm>=dy.t0){dy.e1[i]=Math.max(dy.e1[i],e);dy.f1[i]=Math.max(dy.f1[i],KL*GL*lw[i]*e);}}if(h>0){const t=KL*GL*lw[i]*aw[i]*(h+CQ*h*h)/l;F[I]-=t*x;F[I+1]-=t*y;F[I+2]-=t*z;S[i]+=KL*GL*lw[i]*aw[i]*(1+2*CQ*h)/LA0[i];}}
for(let e=0;e<NE;e++){const i=E[e][0],j=E[e][1],I=i*3,q=j*3,x=P[q]-P[I],y=P[q+1]-P[I+1],z=P[q+2]-P[I+2],l=Math.sqrt(x*x+y*y+z*z)||1e-6,h=l/L[e]-1,v=h>.5?h-.5:0,t=w[e]*(h>0?h+3*h*h+30*v*v:CS*h)/l,s=w[e]*(h>0?1+6*h+60*v:.3)/L[e];S[i]+=s;S[j]+=s;F[I]+=t*x;F[I+1]+=t*y;F[I+2]+=t*z;F[q]-=t*x;F[q+1]-=t*y;F[q+2]-=t*z;}
for(let t=0;t<NT*3;t+=3){const i=TF[t]*3,j=TF[t+1]*3,q=TF[t+2]*3,ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[q]-P[i],vy=P[q+1]-P[i+1],vz=P[q+2]-P[i+2],x=(uy*vz-uz*vy)/6,y=(uz*vx-ux*vz)/6,z=(ux*vy-uy*vx)/6,p=sg*g*(gx*(P[i]+P[j]+P[q])+gy*(P[i+1]+P[j+1]+P[q+1])+gz*(P[i+2]+P[j+2]+P[q+2]))/3;
for(const m of[i,j,q]){const f=mk[m/3];N[m]+=x*f;N[m+1]+=y*f;N[m+2]+=z*f;F[m]+=x*p*f;F[m+1]+=y*p*f;F[m+2]+=z*p*f;}}
for(let j=0;j<JM;j++){const m=(FR+j)*3,w=FI*gw*r.V/JM,d=D3[0]*bn[0]+D3[1]*bn[1]+D3[2]*bn[2];S[FR+j]+=RA[j];for(let c=0;c<3;c++)F[m+c]+=RA[j]*(R0[m+c]-P[m+c])+w*(D3[c]-d*bn[c]);}
let s=0;if(dm){if(k==it){Ps=P.slice();Fs=F.slice();Vv=new Float64Array(NN*3);Po=P.slice();ms=new Float64Array(NN);for(let i=0;i<NN;i++)ms[i]=(i<FR?.621*vs[i]:.931*(TAX?TAX[i]:0)*aw[i])+.15*aw[i];}
Po.set(P);let p=0,q=0;const iw=i=>1/(ms[i]/981+dy.im*S[i]*dt*dt);for(let m=0;m<F3;m++){F[m]-=Fs[m];const e=iw((m/3)|0);p+=F[m]*N[m]*e;q+=N[m]*N[m]*e;s+=N[m]*N[m];}p/=q;for(let m=0;m<F3;m++){Vv[m]+=dt*((F[m]-p*N[m])*iw((m/3)|0)-dy.c*Vv[m]);}
Q.fill(0);for(const [i,j] of E)for(let c=0;c<3;c++){const d=Vv[j*3+c]-Vv[i*3+c];Q[i*3+c]+=d;Q[j*3+c]-=d;}for(let m=0;m<F3;m++)Vv[m]+=dy.sm*Q[m]/C[(m/3)|0];if(k%2==0)for(let i=3;i<MX;i++){const n=cn[i],c=LP1[n],o=st[i]*3;for(let x=0;x<3;x++){for(let j=0;j<n;j++){let s=0;for(let d=0;d<n;d++)s+=c[d]*Vv[o+((j+d)%n)*3+x];Q[j]=s;}for(let j=0;j<n;j++)Vv[o+j*3+x]=Q[j];}}for(let m=0;m<F3;m++)P[m]+=dt*Vv[m];}else{
{let p=0,q=0;for(let m=0;m<F3;m++){const e=1/S[(m/3)|0];p+=F[m]*N[m]*e;q+=N[m]*N[m]*e;}p/=q;for(let m=0;m<F3;m++)F[m]-=p*N[m];}
for(let m=0;m<F3;m++){U[m]=Math.max(-.4,Math.min(.4,.94*U[m]+.35/S[(m/3)|0]*F[m]));P[m]+=U[m];s+=N[m]*N[m];}
for(let v=0;v<NP;v++){for(let p=0;p<2;p++){const X=p?Q:P,Y=p?O:Q;Y.fill(0);for(let e=0;e<NE;e++){const i=E[e][0]*3,j=E[e][1]*3;for(let c=0;c<3;c++){const d=X[j+c]-X[i+c];Y[i+c]+=d;Y[j+c]-=d;}}for(let m=0;m<NN*3;m++)Y[m]=!p&&m>=F3?0:Y[m]/C[(m/3)|0];}
for(let m=0;m<F3;m++)P[m]-=BB*O[m];}}
if((dm||k%4==0)&&gf>0&&gm>0){let q=0;const t=[0,0,0];for(let i=0;i<FR;i++)if(kq[i]>0){q+=kq[i];for(let c=0;c<3;c++)t[c]+=kq[i]*(P[i*3+c]-R0[i*3+c]-ub[c]);}const e=t[0]*bn[0]+t[1]*bn[1]+t[2]*bn[2];if(q>0)for(let c=0;c<3;c++)ug[c]+=(dm?1:.3)*(gm*(t[c]-e*bn[c])/q-ug[c]);}
if(dm||k%4==0){for(let c=0;c<3;c++){ub[c]=0;for(let j=0;j<JM;j++)ub[c]+=(P[(FR+j)*3+c]-R0[(FR+j)*3+c])/JM;}const d=ub[0]*bn[0]+ub[1]*bn[1]+ub[2]*bn[2];for(let c=0;c<3;c++)ub[c]-=d*bn[c];if(dm?k%16==0:k%40==0||k>it-9){pat();V0=vol(pb)+sg*(r.V+(r.Vx||0));}}
if(k%4==0&&!dm)for(let i=3;i<MX;i++){const n=cn[i],c=LP[n],o=st[i]*3;for(let x=0;x<3;x++){for(let j=0;j<n;j++){let s=0;for(let d=0;d<n;d++){const m=o+((j+d)%n)*3+x;s+=c[d]*(P[m]-R0[m]);}Q[j]=s;}for(let j=0;j<n;j++)P[o+j*3+x]=R0[o+j*3+x]+Q[j];}}
for(let r=0;r<(k>it-9?4:1);r++){const la=(V0-vol(P))/s;for(let m=0;m<F3;m++)P[m]+=la*N[m];for(let i=0;i<FX;i++)push(P,i*3,ow);}if(dm&&k>it){for(let m=0;m<F3;m++)Vv[m]=Math.max(-600,Math.min(600,(P[m]-Po[m])/dt));dy.rec(tm,P);}else if(dm)P.set(Ps);
if(ow||k%60==59)yield k/it;}
return P;}
function touch(P,Q){face(P,g1);face(Q,g2);for(const [X,own,oth] of[[P,g1,g2],[Q,g2,g1]])for(let i=0;i<FR;i++){const x=X[i*3],y=X[i*3+1],z=X[i*3+2],o=at2(oth,y,z);if(o>500)continue;const d=.1-x-o;if(d>0&&x<at2(own,y,z)+1){const G=(q,w)=>{const u=at2(oth,y+q,z+w),v=at2(oth,y-q,z-w);return u>500||v>500?(u>500&&v>500?0:u>500?(o-v)/.75:(u-o)/.75):(u-v)/1.5;},p=Math.max(-6,Math.min(6,G(.75,0))),w=Math.max(-6,Math.min(6,G(0,.75))),l=Math.min(.6,d/2)/(1+p*p+w*w);X[i*3]+=l;X[i*3+1]+=l*p;X[i*3+2]+=l*w;}}}
function* pair(r,it,gR,gL){const a={},b={},p=sim(r,1,it,gR,a),q=sim(r,1,it,gL,b);let k=0;while(true){const x=p.next(),y=q.next();if(x.done){for(let i=0;i<4;i++)touch(x.value,y.value);return[x.value,y.value];}touch(a.P,b.P);if(++k%10==0)yield k/it;}}
let sg=1;{const r=rest(3000);sg=vol(r.P)>0?1:-1;}
const I0=900,I1=2400;
function setp(){GMX=val('X')/100;gw=val('R')/100;NS=val('P')/100;NZ=13.6+val('I')/(val('f')/163);SKL=val('O')/100;SE=SKL>0?SEW:null;X0=val('d')/2;mkT(bodyBMI(IN),val('f'),val('m'),val('k')-6);LD=val('D');FN=val('Q')/100;AX=val('F');SKF=.4*val('J');UA=val('L')/100;US=val('M')/100;setW(val('E')/100);rho=val('u');gf=val('A')/100;gk=val('K');gv=val('B')/100;gu=val('C')/100;GL=val('G');gs=-val('S')/100;LT=val('T');LV=val('U');LH=val('W');FI=Math.max(.01,val('N')/100);sk=val('x')/100;slp=val('j');a=val('r');hf=val('h');sl=val('l')/100;ks=.4*val('e');af=val('n');ar0=val('w');th=val('p')*PI/180;ph=val('q')*PI/180;}
const DM0=.115,DM1=.0162,DMC=z=>Math.max(0,(z-DM0)/DM1);

// ---- what the page and the tests call. Both generators yield their progress (0..1) ----

/** For tests: a generator function (arrays, scalars) that runs instead of the rounds, or null. */
export const setIteration=f=>{ITER=f;};

/** raw: the 39 inputs. load: load of every strand in a run or walk (weakened by input E). stretch: skin load per edge (input O). */
export function* solve({raw,load=null,stretch=null}){IN=raw;WK=load?mkW(load):null;SEW=stretch;setp();
const r=rest(raw.v),gdir=m=>[m*Math.sin(ph),Math.sin(th)*Math.cos(ph),-Math.cos(th)*Math.cos(ph)],w1=I1*(ph?2:1),tot=I0+w1;RST=r;
const part=function*(g,a,b){let o;while(!(o=g.next()).done)yield(a+o.value*b)/tot;return o.value;};
const p0=yield* part(sim(r,0,I0),0,I0),q=yield* part(ph?pair(r,I1,gdir(1),gdir(-1)):sim(r,1,I1,gdir(1)),I0,w1),p1=ph?q:[q,q];START=p1[0];
return{finite:[p0,...p1].every(p=>p.every(Number.isFinite)),by:'JS',
S:[[p0,p0],p1],rest:{P:r.P,Z:r.Z,hc:r.hc},anchor:ANG,strand:LWG,wall:PBG,depth:HSG,weak:DMG,weakShare:WK,
trunk:{tA:tA.slice(),tB:tB.slice(),tC:tC.slice(),tP:tP.slice()},
k:{NZ,LS,th,ph,a,rho,ar0,af,GL,gf,GMX,gw,gu,gv,gvS,b0,bn,E1,E2,BO3,sg}};}

/** Walking or running with the shape of the last solve(). */
export function* motion({kind,damping}){const dy=mkDy(kind,DMC(damping)),it=300,tot=(it+dy.n)/it;dy.init=START.slice();
const g=sim(RST,1,it,[0,0,-1],null,dy);let o;while(!(o=g.next()).done)yield Math.min(.99,o.value/tot);
if(dy.fr.length<30||!o.value.every(Number.isFinite))return{failed:true};
return{kind,wall:PBG,depth:HSG,T:dy.T,t0:dy.t0,damping:dy.c,frames:dy.fr,track:dy.tr,bob:bobOf(kind),anchor:dy.AN,strand:dy.lw,free:dy.LA0,force:KL*GL,cq:CQ,e0:dy.e0,e1:dy.e1,f1:dy.f1};}

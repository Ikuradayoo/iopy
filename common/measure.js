import { T, TF, NT, M, FR, cn, st, nd, wa, H } from './grid.js';
// average volume of one side for a BMI, and the BMI without the extra weight of the breasts (o: the 39 inputs)
export const VT=b=>Math.max(80,430+33*(b-22)),bodyBMI=o=>{let q=o.b;const h=o.f/100;for(let i=0;i<60;i++)q+=.5*(o.b-1.9*(o.v-VT(q))/1000/h/h-q);return Math.max(15,q);};
// distance of both sides from the middle of the body, as a height map
export const GY=96,GZ=120,GC=.75,g1=new Float64Array(GY*GZ),g2=new Float64Array(GY*GZ);
export function face(P,g){g.fill(1e3);for(let t=0;t<NT*3;t+=3){const i=TF[t]*3,j=TF[t+1]*3,k=TF[t+2]*3;if(Math.min(P[i],P[j],P[k])>14)continue;const ay=P[i+1]/GC+28,az=P[i+2]/GC+60,by=P[j+1]/GC+28,bz=P[j+2]/GC+60,cy=P[k+1]/GC+28,cz=P[k+2]/GC+60,d=(by-ay)*(cz-az)-(cy-ay)*(bz-az);if(Math.abs(d)<1e-9)continue;
const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(GY-1,Math.floor(Math.max(ay,by,cy))),z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(GZ-1,Math.floor(Math.max(az,bz,cz)));
for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const u=((y-ay)*(cz-az)-(cy-ay)*(z-az))/d,v=((by-ay)*(z-az)-(y-ay)*(bz-az))/d;if(u<-1e-6||v<-1e-6||u+v>1.000001)continue;const x=P[i]+u*(P[j]-P[i])+v*(P[k]-P[i]),q=y*GZ+z;if(x<g[q])g[q]=x;}}}
export const at2=(g,y,z)=>{const a=y/GC+28,b=z/GC+60,i=Math.floor(a),j=Math.floor(b);if(i<0||j<0||i>=GY-1||j>=GZ-1)return 1e3;const p=a-i,q=b-j,A=g[i*GZ+j],B=g[i*GZ+j+1],C=g[(i+1)*GZ+j],D=g[(i+1)*GZ+j+1];if(Math.max(A,B,C,D)>500)return Math.min(A,B,C,D);return(1-p)*((1-q)*A+q*B)+p*((1-q)*C+q*D);};
export const gap2=(P,Q)=>{face(P,g1);face(Q,g2);let m=1e3;for(let i=0;i<GY*GZ;i++)if(g1[i]<500&&g2[i]<500)m=Math.min(m,g1[i]+g2[i]);return m;};
// length along the skin from the tip to the fold below
export const NIMF=P=>{let t=0,p=0;for(let g=1;g<=M;g++){let b=st[g],q=1e9;for(let k=0;k<cn[g];k++){const c=Math.cos(wa(nd[st[g]+k][1]));if(c<q){q=c;b=st[g]+k;}}t+=H(P[b*3]-P[p*3],P[b*3+1]-P[p*3+1],P[b*3+2]-P[p*3+2]);p=b;}return t;};
// depth of a dent in the surface
export const dent=P=>{let q=0;for(let i=6;i<M;i++){const n=cn[i],o=st[i],h=Math.round(n/7),c=[0,0,0],g=(j,x)=>P[(o+(j+n)%n)*3+x];for(let j=0;j<n;j++)for(let x=0;x<3;x++)c[x]+=g(j,x)/n;for(let j=0;j<n;j++)q=Math.max(q,H(...[0,1,2].map(x=>(g(j+h,x)+g(j-h,x))/2-c[x]))-H(...[0,1,2].map(x=>g(j,x)-c[x])));}return q;};
